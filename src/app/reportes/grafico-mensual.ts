import { formatDate } from '@angular/common';
import { Chart, ChartConfiguration, Plugin } from 'chart.js';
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

/** Porcentaje de la cartera atendido ("2,1%" bajo 10, "35%" desde 10); null sin cartera o con cartera 0. */
export function porcentajeAtendido(atendidos: number, cartera: number | null): string | null {
  if (!cartera) {
    return null;
  }
  const pct = (atendidos / cartera) * 100;
  return `${pct < 10 ? pct.toFixed(1).replace('.', ',') : Math.round(pct)}%`;
}

/**
 * Líneas del texto sobre la barra: los atendidos (con cartera, "atendidos / cartera") y siempre el porcentaje
 * atendido; sin foto de cartera (o cartera 0) no hay porcentaje y quedan solo los atendidos.
 */
export function textoTope(atendidos: number, cartera: number | null, conCartera: boolean): string[] {
  const pct = porcentajeAtendido(atendidos, cartera);
  if (pct === null) {
    return [String(atendidos)];
  }
  return [conCartera ? `${atendidos} / ${cartera}` : String(atendidos), pct];
}

/** Texto al pasar sobre una barra: atendidos y la cartera de clientes asociados del mes. */
export function etiquetaTooltip(nombre: string, atendidos: number, cartera: number | null): string[] {
  const pct = porcentajeAtendido(atendidos, cartera);
  return [`${nombre}`, `Atendidos: ${atendidos}${pct ? ` (${pct})` : ''}`,
    cartera === null ? 'Cartera: sin registro' : `Cartera: ${cartera} clientes`];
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

/** Una barra (pila) a rotular: índice del mes, pila (vendedor) y el total de sus partes visibles. */
export interface TopeBarra {
  pila: string;
  indice: number;
  total: number;
  /** Datasets con valor en esa barra; el tope es el de menor `y` de sus elementos. */
  datasets: number[];
}

type DatasetConPila = { stack?: string; data: unknown[] };

/** Total de cada barra apilada (suma de las partes visibles, sin nulos); omite las barras en 0. */
export function topesDeBarras(datasets: DatasetConPila[], visible: (i: number) => boolean): TopeBarra[] {
  const topes = new Map<string, TopeBarra>();
  datasets.forEach((ds, i) => {
    if (!visible(i)) {
      return;
    }
    const pila = ds.stack ?? String(i);
    ds.data.forEach((v, indice) => {
      if (typeof v !== 'number') {
        return;
      }
      const clave = `${pila}|${indice}`;
      const tope = topes.get(clave) ?? { pila, indice, total: 0, datasets: [] };
      tope.total += v;
      tope.datasets.push(i);
      topes.set(clave, tope);
    });
  });
  return [...topes.values()].filter(t => t.total > 0);
}

/** Texto (una o más líneas) de la barra de la pila `pila` en el mes `indice`. */
export type TextoDeBarra = (pila: string, indice: number, total: number) => string[];

const ALTO_LINEA = 13;
const MARGEN = 4;

/** Escribe texto oscuro con borde blanco: se lee sobre la barra, sobre la parte translúcida y fuera de ella. */
function escribir(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number): void {
  ctx.strokeText(texto, x, y);
  ctx.fillText(texto, x, y);
}

/**
 * Escribe el texto de cada barra dentro de ella, desde la base hacia arriba (por defecto, el total). Si las
 * líneas caben a lo ancho van horizontales; si no, en una sola línea vertical. Si el texto es más largo que la
 * barra, sigue por encima de ella.
 */
export function etiquetasSobreBarras(textoDe: TextoDeBarra = (_p, _i, total) => [String(total)]): Plugin<'bar'> {
  return {
    id: 'etiquetasSobreBarras',
    afterDatasetsDraw(chart: Chart<'bar'>) {
      const ctx = chart.ctx;
      ctx.save();
      ctx.font = '600 11px sans-serif';
      ctx.fillStyle = '#212529';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      for (const tope of topesDeBarras(chart.data.datasets as DatasetConPila[], i => chart.isDatasetVisible(i))) {
        const barras = tope.datasets.map(i => chart.getDatasetMeta(i).data[tope.indice]).filter(b => !!b);
        if (!barras.length) {
          continue;
        }
        const { x, width } = barras[0].getProps(['x', 'width'], true) as { x: number; width: number };
        // Base de la pila: el pixel más bajo (mayor y) entre las bases de sus partes.
        const base = Math.max(...barras.map(b => (b.getProps(['base'], true) as { base: number }).base));
        const lineas = textoDe(tope.pila, tope.indice, tope.total);
        if (lineas.every(l => ctx.measureText(l).width <= width - 2)) {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          lineas.forEach((l, n) => escribir(ctx, l, x, base - MARGEN - (lineas.length - 1 - n) * ALTO_LINEA));
        } else {
          ctx.save();
          ctx.translate(x, base - MARGEN);
          ctx.rotate(-Math.PI / 2);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          escribir(ctx, lineas.join('  '), 0, 0);
          ctx.restore();
        }
      }
      ctx.restore();
    }
  };
}

/**
 * Barras agrupadas por mes: una barra por vendedor, en su color, con los clientes distintos atendidos.
 * Con `conCartera`, encima de los atendidos se apila (mismo color, translúcido) el resto de su cartera,
 * así la altura total de la barra es la cartera del mes. Cada barra lleva dentro sus atendidos o, con
 * cartera, "atendidos / cartera"; siempre con el porcentaje atendido.
 * Sin leyenda: los colores se explican en el (i).
 */
export function graficoMensual(series: SerieMensualVendedor[], colorDe: (s: SerieMensualVendedor) => string,
  conCartera = false): ChartConfiguration<'bar'> {
  const meses = series[0]?.puntos.map(p => p.mes) ?? [];
  const porCodigo = new Map(series.map(s => [s.codigoVendedor, s]));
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
    plugins: [etiquetasSobreBarras((pila, indice) => {
      const punto = porCodigo.get(pila)?.puntos[indice];
      return punto ? textoTope(punto.atendidos, punto.cartera, conCartera) : [];
    })],
    options: {
      responsive: true,
      maintainAspectRatio: false,
      // El texto va dentro de la barra; este margen solo evita que el de la barra más alta toque el borde.
      layout: { padding: { top: 8 } },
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
