import type { Feature, MultiPolygon, Polygon, Position } from 'geojson';
import { escaparHtml } from './capa-clientes';
import { RepartoVendedorDTO, TerritorioDTO } from './models/model';
import type { GeoComunas } from './territorio.service';

/** Clientes activos mínimos para que una comuna entre al territorio. */
export const UMBRAL_CLIENTES = 35;
export const COLOR_SIN_VENDEDOR = '#9e9e9e';
/** Piezas del contorno más chicas que esto (islotes, astillas de la unión) se descartan. */
const AREA_MINIMA_KM2 = 0.5;

export const OPACIDAD_RELLENO = 0.45;
export const OPACIDAD_HOVER = 0.7;
export const OPACIDAD_SELECCION = 0.8;
export const ESTILO_LINEA = { color: '#000000', weight: 1, opacity: 0.9 };
export const ESTILO_HOVER = { color: '#000000', weight: 3, opacity: 1 };
/** Se dibujan en orden: negro grueso abajo y blanco encima. */
export const ESTILOS_SELECCION = [{ color: '#000000', weight: 7, opacity: 1 }, { color: '#ffffff', weight: 3, opacity: 1 }];
export const ESTILO_CONTORNO = { color: '#1a5276', weight: 3, opacity: 1 };

export interface ComunaTerritorio {
  comuna: string;
  feature: Feature<Polygon | MultiPolygon, { comuna: string }>;
  clientes: number;
  /** Código del vendedor con más clientes en la comuna; null si ninguno tiene vendedor. */
  principal: string | null;
  /** Porcentaje entero de los clientes de la comuna que son del principal. */
  participacion: number;
  reparto: RepartoVendedorDTO[];
}

/** El vendedor con más clientes, sin contar a los clientes sin vendedor. */
export function vendedorPrincipal(reparto: RepartoVendedorDTO[]): string | null {
  return reparto
    .filter(r => r.codigoVendedor !== null)
    .reduce<RepartoVendedorDTO | null>((mejor, r) => (!mejor || r.clientes > mejor.clientes ? r : mejor), null)
    ?.codigoVendedor ?? null;
}

/** Comunas que se dibujan: con polígono y con al menos `umbral` clientes activos. */
export function comunasDelTerritorio(geo: GeoComunas, dto: TerritorioDTO, umbral = UMBRAL_CLIENTES): ComunaTerritorio[] {
  const poligonos = new Map(geo.features.map(f => [f.properties.comuna, f]));
  return dto.comunas
    .filter(c => c.clientes >= umbral && poligonos.has(c.comuna))
    .map(c => {
      const principal = vendedorPrincipal(c.reparto);
      const delPrincipal = c.reparto.find(r => r.codigoVendedor === principal)?.clientes ?? 0;
      return {
        comuna: c.comuna,
        feature: poligonos.get(c.comuna)!,
        clientes: c.clientes,
        principal,
        participacion: c.clientes > 0 ? Math.round((100 * delPrincipal) / c.clientes) : 0,
        reparto: c.reparto,
      };
    });
}

function filaVendedor(r: RepartoVendedorDTO, nombre: string, color: string): string {
  const rutas = r.rutas.map(ruta => ruta.descripcion ?? ruta.codigo ?? 'Sin ruta').join(', ');
  return `<div class="popup-comuna__fila"><span class="popup-comuna__punto" style="background:${escaparHtml(color)}"></span>`
    + `<span class="popup-comuna__vendedor">${escaparHtml(nombre)}<br><span class="popup-comuna__rutas">${escaparHtml(rutas)}</span></span>`
    + `<span class="popup-comuna__num">${r.clientes}</span></div>`;
}

/** Tarjeta de la comuna: quién la cubre (y con qué porcentaje) y quién más atiende ahí, con sus rutas. */
export function contenidoPopupComuna(c: ComunaTerritorio, nombreVendedor: (codigo: string | null) => string,
  colorVendedor: (codigo: string | null) => string): string {
  const fila = (r: RepartoVendedorDTO) => filaVendedor(r, nombreVendedor(r.codigoVendedor), colorVendedor(r.codigoVendedor));
  const principal = c.reparto.find(r => r.codigoVendedor === c.principal);
  const otros = c.reparto.filter(r => r !== principal);
  return `<div class="popup-cliente popup-comuna"><div class="popup-cliente__titulo">${escaparHtml(c.comuna)}</div>`
    + `<div class="popup-cliente__detalle">${c.clientes} clientes</div>`
    + (principal ? `<div class="popup-comuna__seccion">Cubre (${c.participacion}%)</div>${fila(principal)}` : '')
    + (otros.length ? `<div class="popup-comuna__seccion">También atienden aquí</div>${otros.map(fila).join('')}` : '')
    + '</div>';
}

/** Área aproximada de un anillo [lon, lat] en km² (suficiente para descartar astillas). */
function areaKm2(anillo: Position[]): number {
  const latMedia = anillo.reduce((s, p) => s + p[1], 0) / anillo.length;
  const kx = 111.32 * Math.cos((latMedia * Math.PI) / 180);
  const ky = 110.57;
  let doble = 0;
  for (let i = 0; i < anillo.length - 1; i++) {
    doble += anillo[i][0] * kx * anillo[i + 1][1] * ky - anillo[i + 1][0] * kx * anillo[i][1] * ky;
  }
  return Math.abs(doble) / 2;
}

/** Unión de las comunas: solo el borde exterior, sin huecos ni piezas de menos de 0,5 km². */
export async function contornoExterior(comunas: ComunaTerritorio[]): Promise<Feature<Polygon | MultiPolygon> | null> {
  if (comunas.length === 0) return null;
  const { default: polygonClipping } = await import('polygon-clipping');
  const geometrias = comunas.map(c => (c.feature.geometry.type === 'Polygon'
    ? [c.feature.geometry.coordinates] : c.feature.geometry.coordinates) as Position[][][]);
  const union = polygonClipping.union(...(geometrias as [any, ...any[]]));
  const piezas = union
    .map(poligono => [poligono[0]])
    .filter(poligono => areaKm2(poligono[0] as Position[]) >= AREA_MINIMA_KM2);
  if (piezas.length === 0) return null;
  return {
    type: 'Feature',
    properties: {},
    geometry: piezas.length === 1
      ? { type: 'Polygon', coordinates: piezas[0] as Position[][] }
      : { type: 'MultiPolygon', coordinates: piezas as Position[][][] },
  };
}
