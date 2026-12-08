import { VendedorDTO } from 'app/mapa/models/model';
import { ClienteMes, ReporteClientesMes, VendedorMes } from './models/reporte-clientes.models';

export interface FilaClienteMes {
  /** Etiqueta del vendedor ("03 · Juan Pérez"), repetida en cada fila de sus clientes. */
  vendedor: string;
  cliente: ClienteMes;
}

export interface GrupoVendedorMes {
  vendedor: VendedorMes;
  clientes: ClienteMes[];
}

export function etiquetaVendedor(v: VendedorMes): string {
  const nombre = (v.nombreVendedor ?? '').trim();
  return nombre ? `${v.codigoVendedor} · ${nombre}` : v.codigoVendedor;
}

/**
 * Vendedores activos sin repetir código (el código identifica al vendedor; la BD puede traer tipo 0 y 1 de la misma
 * persona). Entre repetidos queda el que tiene nombre y, si empatan, el de menor tipo. Ordenados por nombre.
 */
export function vendedoresUnicos(lista: VendedorDTO[]): VendedorDTO[] {
  const porCodigo = new Map<string, VendedorDTO>();
  for (const v of lista.filter(x => x.activo !== false)) {
    const clave = v.codigo.trim();
    const actual = porCodigo.get(clave);
    if (!actual || mejorQue(v, actual)) {
      porCodigo.set(clave, { ...v, codigo: clave });
    }
  }
  return [...porCodigo.values()].sort((a, b) => (a.nombre ?? '').localeCompare(b.nombre ?? '', 'es'));
}

function mejorQue(a: VendedorDTO, b: VendedorDTO): boolean {
  const conNombreA = !!(a.nombre ?? '').trim();
  const conNombreB = !!(b.nombre ?? '').trim();
  if (conNombreA !== conNombreB) {
    return conNombreA;
  }
  return (a.tipo ?? '').localeCompare(b.tipo ?? '') < 0;
}

/** Aplana el reporte en una fila por (vendedor, cliente), en el orden recibido. */
export function filasMes(r: ReporteClientesMes): FilaClienteMes[] {
  return r.vendedores.flatMap(v => v.clientes.map(cliente => ({ vendedor: etiquetaVendedor(v), cliente })));
}

/** Reagrupa filas (p. ej. ya filtradas por el buscador) por vendedor; omite vendedores sin filas. */
export function agruparPorVendedor(r: ReporteClientesMes, filas: FilaClienteMes[]): GrupoVendedorMes[] {
  return r.vendedores
    .map(vendedor => ({
      vendedor,
      clientes: filas.filter(f => f.vendedor === etiquetaVendedor(vendedor)).map(f => f.cliente)
    }))
    .filter(g => g.clientes.length > 0);
}

/** 'YYYY-MM-DD' → 'dd-MM-yyyy' sin pasar por Date (evita desfases de zona horaria). */
export function formatearFecha(iso: string): string {
  const [a, m, d] = iso.split('-');
  return `${d}-${m}-${a}`;
}
