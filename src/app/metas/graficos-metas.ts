import { formatDate } from '@angular/common';
import { Chart, ChartConfiguration, LegendItem, Plugin } from 'chart.js';
import { formatearAvance, formatearPesos, tieneMeta } from './formato-metas';
import { MetaVendedorFila, TableroMeta } from './models/meta.models';

const LOCALE = 'es-CL';
export const COLOR_VENDIDO = 'rgba(13, 110, 253, 0.55)';
export const COLOR_LINEA = '#198754';
const COLOR_META = '#dc3545';
export const COLOR_MARCA_EJE = '#6c757d';
const COLOR_META_BARRA = 'rgba(220, 53, 69, 0.45)';

/** "2026-11" -> "nov 2026" (sin el punto final que es-CL pueda agregar a la abreviatura). */
function etiquetaMes(periodo: string): string {
  const [anio, mes] = periodo.split('-').map(Number);
  return formatDate(new Date(anio, mes - 1, 1), 'MMM y', LOCALE).replace('.', '');
}

/** Ícono de la leyenda según el tipo de serie: línea para 'line', rectángulo para 'bar'. */
export function estiloLeyenda(item: LegendItem, tipo: string | undefined): LegendItem {
  return tipo === 'line'
    ? { ...item, pointStyle: 'line', lineWidth: 3 }
    : { ...item, pointStyle: 'rect' };
}

function opciones(): ChartConfiguration<'bar' | 'line'>['options'] {
  return {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: {
        // Marca de cada mes/día (la rayita que va del eje a la etiqueta) más oscura que la grilla.
        grid: { tickColor: COLOR_MARCA_EJE }
      },
      y: {
        beginAtZero: true,
        ticks: { callback: (valor) => formatearPesos(Number(valor)) }
      }
    },
    plugins: {
      legend: {
        labels: {
          // En la leyenda, las series de línea (acumulado y meta del mes) se muestran como
          // una línea, con su trazo punteado si lo tienen; las de barra, como rectángulo.
          usePointStyle: true,
          generateLabels: (chart) => Chart.defaults.plugins.legend.labels.generateLabels(chart)
            .map(item => estiloLeyenda(item, chart.data.datasets[item.datasetIndex ?? 0]?.type))
        }
      },
      tooltip: {
        callbacks: {
          label: (contexto) => {
            const valor = contexto.parsed.y;
            return `${contexto.dataset.label}: ${valor === null ? '—' : formatearPesos(valor)}`;
          }
        }
      }
    }
  };
}

export function graficoDiario(t: TableroMeta): ChartConfiguration<'bar' | 'line'> {
  const vendidos = t.diario.map(d => d.vendido);
  let corrido = 0;
  const acumulado = vendidos.map(v => (corrido += v));

  const datasets: ChartConfiguration<'bar' | 'line'>['data']['datasets'] = [
    { type: 'bar', label: 'Vendido del día', data: vendidos, backgroundColor: COLOR_VENDIDO },
    {
      type: 'line', label: 'Acumulado del mes', data: acumulado,
      borderColor: COLOR_LINEA, backgroundColor: COLOR_LINEA, pointRadius: 2
    }
  ];
  if (tieneMeta(t.meta)) {
    datasets.push({
      type: 'line', label: 'Meta del mes', data: vendidos.map(() => t.meta as number),
      borderColor: COLOR_META, backgroundColor: COLOR_META, borderDash: [6, 4], pointRadius: 0,
      // Oculta por defecto: al lado de las barras diarias aplana el gráfico. Se activa en la leyenda.
      hidden: true
    });
  }

  return {
    type: 'bar',
    data: { labels: t.diario.map(d => String(Number(d.fecha.slice(8, 10)))), datasets },
    options: opciones()
  };
}

export function graficoMensual(t: TableroMeta): ChartConfiguration<'bar' | 'line'> {
  const etiquetas = t.mensual.map(m => etiquetaMes(m.periodo));

  return {
    type: 'bar',
    data: {
      labels: etiquetas,
      // Dos barras por mes, lado a lado: la meta del mes (sin barra si no hay meta) y lo vendido.
      datasets: [
        {
          type: 'bar', label: 'Meta', data: t.mensual.map(m => (tieneMeta(m.meta) ? m.meta : null)),
          backgroundColor: COLOR_META_BARRA
        },
        { type: 'bar', label: 'Vendido', data: t.mensual.map(m => m.vendido), backgroundColor: COLOR_VENDIDO }
      ]
    },
    options: opciones()
  };
}

/** Texto sobre las barras de un vendedor: avance ("78,0 %" o "Sin meta") y cantidad de ventas. */
export function textoVendedor(f: MetaVendedorFila): string[] {
  return [formatearAvance(f.avance), `${f.cantidadVentas} ${f.cantidadVentas === 1 ? 'venta' : 'ventas'}`];
}

const ALTO_LINEA_TEXTO = 13;

/** Escribe sobre cada par de barras (meta y vendido) el avance y la cantidad de ventas del vendedor. */
function textoVendedores(filas: MetaVendedorFila[]): Plugin<'bar'> {
  return {
    id: 'textoVendedores',
    afterDatasetsDraw(chart: Chart<'bar'>) {
      const ctx = chart.ctx;
      ctx.save();
      ctx.font = '600 11px sans-serif';
      ctx.fillStyle = '#343a40';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      filas.forEach((fila, i) => {
        const barras = chart.data.datasets
          .map((_d, d) => (chart.isDatasetVisible(d) ? chart.getDatasetMeta(d).data[i] : undefined))
          .filter(b => !!b);
        if (!barras.length) {
          return;
        }
        const props = barras.map(b => b!.getProps(['x', 'y'], true) as { x: number; y: number });
        const x = props.reduce((suma, p) => suma + p.x, 0) / props.length;
        const y = Math.min(...props.map(p => p.y));
        const lineas = textoVendedor(fila);
        lineas.forEach((l, n) => ctx.fillText(l, x, y - 3 - (lineas.length - 1 - n) * ALTO_LINEA_TEXTO));
      });
      ctx.restore();
    }
  };
}

/**
 * Meta y vendido de cada vendedor, en dos barras lado a lado (como "Últimos 12 meses"), con el avance y la cantidad
 * de ventas escritos encima. Un clic en las barras de un vendedor lo elige.
 */
export function graficoVendedores(filas: MetaVendedorFila[], alElegir: (f: MetaVendedorFila) => void):
  ChartConfiguration<'bar'> {
  const base = opciones() as ChartConfiguration<'bar'>['options'];
  return {
    type: 'bar',
    data: {
      labels: filas.map(f => f.nombre ?? f.codigo),
      datasets: [
        { label: 'Meta', data: filas.map(f => (tieneMeta(f.meta) ? f.meta : null)), backgroundColor: COLOR_META_BARRA },
        { label: 'Vendido', data: filas.map(f => f.vendido), backgroundColor: COLOR_VENDIDO }
      ]
    },
    plugins: [textoVendedores(filas)],
    options: {
      ...base,
      // Espacio arriba para las dos líneas de texto de la barra más alta.
      layout: { padding: { top: 32 } },
      onClick: (_evento, elementos) => {
        const fila = elementos.length ? filas[elementos[0].index] : undefined;
        if (fila) {
          alElegir(fila);
        }
      },
      onHover: (evento, elementos) => {
        const lienzo = evento.native?.target as HTMLElement | undefined;
        if (lienzo) {
          lienzo.style.cursor = elementos.length ? 'pointer' : 'default';
        }
      }
    }
  };
}
