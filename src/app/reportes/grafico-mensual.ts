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

/** Mismo color con transparencia (acepta '#rrggbb' y 'hsl(h, s%, l%)'); otro formato se devuelve igual. */
export function transparentar(color: string, alfa = 0.3): string {
  if (/^#[0-9a-f]{6}$/i.test(color)) {
    return color + Math.round(alfa * 255).toString(16).padStart(2, '0');
  }
  const hsl = color.match(/^hsl\((.+)\)$/i);
  return hsl ? `hsla(${hsl[1]}, ${alfa})` : color;
}

/** Clientes de la cartera sin atender en el mes (null si no hay foto; nunca negativo). */
export function sinAtender(cartera: number | null, atendidos: number): number | null {
  return cartera === null ? null : Math.max(cartera - atendidos, 0);
}

/**
 * Barras agrupadas por mes: una barra por vendedor, en su color, con los clientes distintos atendidos.
 * Con `conCartera`, encima de los atendidos se apila (mismo color, translúcido) el resto de su cartera,
 * así la altura total de la barra es la cartera del mes. Sin leyenda: los colores se explican en el (i).
 */
export function graficoMensual(series: SerieMensualVendedor[], colorDe: (s: SerieMensualVendedor) => string,
  conCartera = false): ChartConfiguration<'bar'> {
  const meses = series[0]?.puntos.map(p => p.mes) ?? [];
  // Vendedor de cada dataset, para el tooltip (con cartera hay dos datasets por vendedor).
  const serieDe: SerieMensualVendedor[] = [];
  const datasets = series.flatMap(s => {
    const color = colorDe(s);
    const pila = [{
      label: nombreSerie(s), data: s.puntos.map(p => p.atendidos) as (number | null)[],
      backgroundColor: color, borderColor: color, stack: s.codigoVendedor
    }];
    if (conCartera) {
      pila.push({
        label: `${nombreSerie(s)} (sin atender)`, data: s.puntos.map(p => sinAtender(p.cartera, p.atendidos)),
        backgroundColor: transparentar(color), borderColor: color, stack: s.codigoVendedor
      });
    }
    pila.forEach(() => serieDe.push(s));
    return pila;
  });
  return {
    type: 'bar',
    data: { labels: meses.map(etiquetaMes), datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { stacked: true },
        y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (c) => {
              const s = serieDe[c.datasetIndex];
              const punto = s?.puntos[c.dataIndex];
              return etiquetaTooltip(s ? nombreSerie(s) : '', punto?.atendidos ?? 0, punto?.cartera ?? null);
            }
          }
        }
      }
    }
  };
}
