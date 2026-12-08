import { ReporteClientesMes } from './models/reporte-clientes.models';
import { generarPdfReporteClientes } from './documento-reporte-clientes';

const reporte: ReporteClientesMes = {
  mes: '2026-11',
  cantidadClientes: 2,
  cantidadVentas: 3,
  total: 350000,
  vendedores: [
    {
      codigoVendedor: '01', tipoVendedor: 'V', nombreVendedor: 'Ana Pérez',
      cantidadClientes: 2, cantidadVentas: 3, total: 350000,
      clientes: [
        {
          codigo: 'C1', rut: '11111111-1', razon: 'Almacén Uno', cantidadVentas: 2, total: 300000,
          ventas: [{ id: 1, fecha: '2026-11-03', monto: 100000 }, { id: 2, fecha: '2026-11-17', monto: 200000 }],
        },
        {
          codigo: 'C2', rut: '22222222-2', razon: 'Botillería Dos', cantidadVentas: 1, total: 50000,
          ventas: [{ id: 3, fecha: '2026-11-20', monto: 50000 }],
        },
      ],
    },
  ],
};

function texto(r: ReporteClientesMes, filtros: string): string {
  const doc = generarPdfReporteClientes(r, filtros);
  return new TextDecoder('latin1').decode(doc.output('arraybuffer'));
}

describe('generarPdfReporteClientes', () => {
  it('incluye título, filtros, vendedor, clientes, ventas y total del mes', () => {
    const t = texto(reporte, 'Vendedor: 01 · Ana Pérez');
    expect(t).toContain('Clientes por vendedor');
    expect(t).toContain('2026-11');
    expect(t).toContain('Vendedor: 01');
    expect(t).toContain('Almac');
    expect(t).toContain('Botiller');
    expect(t).toContain('03-11-2026');
    expect(t).toContain('20-11-2026');
    expect(t).toContain('$ 100.000');
    expect(t).toContain('Total del mes');
    expect(t).toContain('$ 350.000');
  });

  it('con un reporte sin vendedores igual genera una página con el total del mes', () => {
    const vacio: ReporteClientesMes = { mes: '2026-11', cantidadClientes: 0, cantidadVentas: 0, total: 0, vendedores: [] };
    const doc = generarPdfReporteClientes(vacio, '');
    expect(doc.getNumberOfPages()).toBe(1);
  });
});
