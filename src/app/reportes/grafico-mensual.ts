import { formatDate } from '@angular/common';
import { Chart, ChartConfiguration, LegendItem } from 'chart.js';
import { SerieMensualVendedor } from './models/reporte-clientes.models';

const LOCALE = 'es-CL';
/** La cartera se distingue de los atendidos por el trazo punteado; el color identifica al vendedor. */
export const TRAZO_CARTERA = [6, 4];

/** "2026-12" -> "dic-26" (sin el punto final que es-CL pueda agregar a la abreviatura). */
export function etiquetaMes(mes: string): string {
  const [anio, m] = mes.split('-').map(Number);
  return formatDate(new Date(anio, m - 1, 1), 'MMM-yy', LOCALE).replace('.', '');
}

export function nombreSerie(s: SerieMensualVendedor): string {
  const nombre = s.nombreVendedor?.trim();
  return nombre ? `${s.codigoVendedor} · ${nombre}` : s.codigoVendedor;
}

/**
 * Dos líneas por vendedor, en su color: atendidos (continua, índice par) y cartera (punteada, índice impar siguiente).
 * La leyenda muestra un ítem por vendedor y al hacer clic oculta o muestra sus dos líneas.
 */
export function graficoMensual(series: SerieMensualVendedor[], colorDe: (s: SerieMensualVendedor) => string):
  ChartConfiguration<'line'> {
  const meses = series[0]?.puntos.map(p => p.mes) ?? [];
  const datasets = series.flatMap(s => {
    const color = colorDe(s);
    const nombre = nombreSerie(s);
    return [
      {
        label: nombre, data: s.puntos.map(p => p.atendidos),
        borderColor: color, backgroundColor: color, pointRadius: 3, spanGaps: false
      },
      {
        label: `${nombre} (cartera)`, data: s.puntos.map(p => p.cartera),
        borderColor: color, backgroundColor: color, borderDash: TRAZO_CARTERA, pointRadius: 2, spanGaps: false
      }
    ];
  });
  return {
    type: 'line',
    data: { labels: meses.map(etiquetaMes), datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 } }
      },
      plugins: {
        legend: {
          labels: {
            usePointStyle: true, pointStyle: 'line',
            filter: (item: LegendItem) => (item.datasetIndex ?? 0) % 2 === 0
          },
          onClick: (_e, item, legend) => alternarVendedor(legend.chart, item.datasetIndex ?? 0)
        },
        tooltip: {
          callbacks: {
            label: (c) => {
              const serie = series[Math.floor(c.datasetIndex / 2)];
              const nombre = serie ? nombreSerie(serie) : '';
              if (c.datasetIndex % 2 === 0) {
                return `${nombre} · Atendidos: ${c.parsed.y}`;
              }
              return `${nombre} · Cartera: ${c.parsed.y === null ? 'sin foto' : c.parsed.y}`;
            }
          }
        }
      }
    }
  };
}

/** Lo que se necesita del gráfico para ocultar o mostrar líneas (sirve para cualquier tipo de Chart). */
export type GraficoAlternable = Pick<Chart, 'isDatasetVisible' | 'setDatasetVisibility' | 'update'>;

/** Oculta o muestra juntas las líneas de atendidos (índice par) y cartera (siguiente) de un vendedor. */
export function alternarVendedor(chart: GraficoAlternable, indiceAtendidos: number): void {
  const visible = !chart.isDatasetVisible(indiceAtendidos);
  chart.setDatasetVisibility(indiceAtendidos, visible);
  chart.setDatasetVisibility(indiceAtendidos + 1, visible);
  chart.update();
}
