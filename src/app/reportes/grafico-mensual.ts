import { formatDate } from '@angular/common';
import { ChartConfiguration } from 'chart.js';
import { SerieMensualVendedor } from './models/reporte-clientes.models';

const LOCALE = 'es-CL';

/** "2026-12" -> "dic-26" (sin el punto final que es-CL pueda agregar a la abreviatura). */
export function etiquetaMes(mes: string): string {
  const [anio, m] = mes.split('-').map(Number);
  return formatDate(new Date(anio, m - 1, 1), 'MMM-yy', LOCALE).replace('.', '');
}

export function nombreSerie(s: SerieMensualVendedor): string {
  const nombre = s.nombreVendedor?.trim();
  return nombre ? `${s.codigoVendedor} · ${nombre}` : s.codigoVendedor;
}

/** Texto al pasar sobre una barra: atendidos y la cartera de clientes asociados del mes. */
export function etiquetaTooltip(nombre: string, atendidos: number, cartera: number | null): string[] {
  return [`${nombre}`, `Atendidos: ${atendidos}`, cartera === null ? 'Cartera: sin registro' : `Cartera: ${cartera} clientes`];
}

/** Vendedores con al menos un cliente atendido en el rango (los demás no aportan barras). */
export function conAtendidos(series: SerieMensualVendedor[]): SerieMensualVendedor[] {
  return series.filter(s => s.puntos.some(p => p.atendidos > 0));
}

/**
 * Barras agrupadas por mes: una barra por vendedor, en su color, con los clientes distintos atendidos.
 * Sin leyenda en el gráfico: los colores se explican en el (i) de la página.
 */
export function graficoMensual(series: SerieMensualVendedor[], colorDe: (s: SerieMensualVendedor) => string):
  ChartConfiguration<'bar'> {
  const meses = series[0]?.puntos.map(p => p.mes) ?? [];
  return {
    type: 'bar',
    data: {
      labels: meses.map(etiquetaMes),
      datasets: series.map(s => {
        const color = colorDe(s);
        return { label: nombreSerie(s), data: s.puntos.map(p => p.atendidos), backgroundColor: color, borderColor: color };
      })
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 } }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (c) => etiquetaTooltip(c.dataset.label ?? '', c.parsed.y ?? 0,
              series[c.datasetIndex]?.puntos[c.dataIndex]?.cartera ?? null)
          }
        }
      }
    }
  };
}
