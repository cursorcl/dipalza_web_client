import { generateColorPellete } from 'app/utils/color-pallet';
import { VendedorDTO } from './models/model';

const PALETTE_SIZE = 20;
const palette = generateColorPellete(PALETTE_SIZE);

/**
 * Hash djb2: determinístico y sin dependencias externas.
 */
function djb2Hash(value: string): number {
  let hash = 5381;
  for (let i = 0; i < value.length; i++) {
    hash = ((hash << 5) + hash + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Color determinístico para un vendedor a partir de su key
 * (`vendedorId_vendedorCodigo`). Misma key -> mismo color siempre,
 * sin importar el orden de llegada ni la sesión.
 */
export function colorForVendedor(key: string): string {
  const index = djb2Hash(key) % palette.length;
  return palette[index];
}

/** Color elegido en el padrón para el vendedor; si no tiene, el automático. */
export function colorVendedor(padron: VendedorDTO[], codigo: string, tipo: string): string {
  return padron.find(v => v.codigo.trim() === codigo.trim() && v.tipo === tipo)?.color
    ?? colorForVendedor(`${codigo}_${tipo}`);
}

/** Convierte un color `hsl(h, s%, l%)` de la paleta a `#rrggbb` (lo que acepta `<input type="color">`). */
export function hslAHex(hsl: string): string {
  const [h, s, l] = (hsl.match(/[\d.]+/g) ?? []).map(Number);
  const sat = s / 100;
  const lum = l / 100;
  const a = sat * Math.min(lum, 1 - lum);
  const canal = (n: number): string => {
    const k = (n + h / 30) % 12;
    const valor = lum - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(valor * 255).toString(16).padStart(2, '0');
  };
  return `#${canal(0)}${canal(8)}${canal(4)}`;
}

/** Color por defecto del vendedor (el mismo que usa el mapa sin color elegido), en `#rrggbb`. */
export function colorAutomaticoHex(codigo: string, tipo: string): string {
  return hslAHex(colorForVendedor(`${codigo}_${tipo}`));
}
