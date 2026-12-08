import { agruparPorVendedor, filasMes, formatearFecha } from './agrupar-reporte';
import { ClienteMes, ReporteClientesMes } from './models/reporte-clientes.models';

function cliente(codigo: string, razon: string): ClienteMes {
  return { codigo, rut: codigo + '-1', razon, cantidadVentas: 1, total: 1000, ventas: [{ id: 1, fecha: '2026-12-01', monto: 1000 }] };
}

const reporte: ReporteClientesMes = {
  mes: '2026-12', cantidadClientes: 3, cantidadVentas: 3, total: 3000,
  vendedores: [
    { codigoVendedor: '03', tipoVendedor: 'V', nombreVendedor: 'Juan Pérez', cantidadClientes: 2, cantidadVentas: 2, total: 2000,
      clientes: [cliente('A', 'Ana'), cliente('B', 'Beto')] },
    { codigoVendedor: '05', tipoVendedor: 'V', nombreVendedor: 'Rosa Díaz', cantidadClientes: 1, cantidadVentas: 1, total: 1000,
      clientes: [cliente('C', 'Carla')] }
  ]
};

describe('agrupar-reporte', () => {
  it('filasMes_aplanaEnOrdenRepitiendoVendedor', () => {
    const filas = filasMes(reporte);
    expect(filas.map(f => f.cliente.razon)).toEqual(['Ana', 'Beto', 'Carla']);
    expect(filas.map(f => f.vendedor)).toEqual(['03 · Juan Pérez', '03 · Juan Pérez', '05 · Rosa Díaz']);
  });

  it('agruparPorVendedor_unaVezPorVendedorConSusClientes', () => {
    const grupos = agruparPorVendedor(reporte, filasMes(reporte).filter(f => f.cliente.razon !== 'Beto'));
    expect(grupos.length).toBe(2);
    expect(grupos[0].vendedor.nombreVendedor).toBe('Juan Pérez');
    expect(grupos[0].clientes.map(c => c.razon)).toEqual(['Ana']);
  });

  it('agruparPorVendedor_omiteVendedoresSinFilas', () => {
    const grupos = agruparPorVendedor(reporte, filasMes(reporte).filter(f => f.cliente.razon === 'Carla'));
    expect(grupos.map(g => g.vendedor.codigoVendedor)).toEqual(['05']);
  });

  it('formatearFecha_conviertePasaADdMmYyyy', () => {
    expect(formatearFecha('2026-12-01')).toBe('01-12-2026');
  });
});
