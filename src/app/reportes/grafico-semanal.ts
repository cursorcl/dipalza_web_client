import { formatDate } from '@angular/common';
import { ChartConfiguration } from 'chart.js';
import { PuntoSemanal } from './models/reporte-clientes.models';

const LOCALE = 'es-CL';
/** Color de ambas líneas cuando no hay un vendedor elegido ("Todos"). */
export const COLOR_NEUTRO = '#6c757d';
/** Atendidos se distingue de Cartera por el trazo punteado, no por el color. */
const TRAZO_ATENDIDOS = [6, 4];

/** "2026-12-07" -> "07-dic" (sin el punto final que es-CL pueda agregar a la abreviatura). */
function etiquetaSemana(semana: string): string {
  const [anio, mes, dia] = semana.split('-').map(Number);
  return formatDate(new Date(anio, mes - 1, dia), 'dd-MMM', LOCALE).replace('.', '');
}

/**
 * Dos líneas por semana: la cartera de la foto semanal (continua) y los clientes distintos
 * atendidos (punteada), ambas del color del vendedor o neutras si no se pasa color.
 */
export function graficoSemanal(puntos: PuntoSemanal[], color: string = COLOR_NEUTRO): ChartConfiguration<'line'> {
  return {
    type: 'line',
    data: {
      labels: puntos.map(p => etiquetaSemana(p.semana)),
      datasets: [
        {
          label: 'Cartera', data: puntos.map(p => p.cartera),
          borderColor: color, backgroundColor: color, pointRadius: 3, spanGaps: false
        },
        {
          label: 'Atendidos', data: puntos.map(p => p.atendidos),
          borderColor: color, backgroundColor: color, borderDash: TRAZO_ATENDIDOS, pointRadius: 3, spanGaps: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 } }
      },
      plugins: {
        legend: { labels: { usePointStyle: true, pointStyle: 'line' } },
        tooltip: {
          callbacks: {
            label: (c) => `${c.dataset.label}: ${c.parsed.y === null ? 'sin foto' : c.parsed.y}`
          }
        }
      }
    }
  };
}
