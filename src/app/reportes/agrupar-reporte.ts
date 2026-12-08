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
  return `${v.codigoVendedor} · ${v.nombreVendedor}`;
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
