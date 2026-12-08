import { formatDate } from '@angular/common';
import { ChartConfiguration } from 'chart.js';
import { COLOR_LINEA, COLOR_VENDIDO } from 'app/metas/graficos-metas';
import { PuntoSemanal } from './models/reporte-clientes.models';

const LOCALE = 'es-CL';
const COLOR_CARTERA = COLOR_VENDIDO.replace(/[\d.]+\)$/, '1)');

/** "2026-12-07" -> "07-dic" (sin el punto final que es-CL pueda agregar a la abreviatura). */
function etiquetaSemana(semana: string): string {
  const [anio, mes, dia] = semana.split('-').map(Number);
  return formatDate(new Date(anio, mes - 1, dia), 'dd-MMM', LOCALE).replace('.', '');
}

/** Dos líneas por semana: la cartera de la foto semanal y los clientes distintos atendidos. */
export function graficoSemanal(puntos: PuntoSemanal[]): ChartConfiguration<'line'> {
  return {
    type: 'line',
    data: {
      labels: puntos.map(p => etiquetaSemana(p.semana)),
      datasets: [
        {
          label: 'Cartera', data: puntos.map(p => p.cartera),
          borderColor: COLOR_CARTERA, backgroundColor: COLOR_CARTERA, pointRadius: 3, spanGaps: false
        },
        {
          label: 'Atendidos', data: puntos.map(p => p.atendidos),
          borderColor: COLOR_LINEA, backgroundColor: COLOR_LINEA, pointRadius: 3, spanGaps: false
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
