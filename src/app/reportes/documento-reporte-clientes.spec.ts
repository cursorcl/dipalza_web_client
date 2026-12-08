import { ReporteClientesMes } from './models/reporte-clientes.models';
import { generarPdfReporteClientes, sanear } from './documento-reporte-clientes';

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
  return new TextDecoder('windows-1252').decode(doc.output('arraybuffer'));
}

describe('generarPdfReporteClientes', () => {
  it('incluye título, filtros, vendedor, clientes, ventas y total del mes', () => {
    const t = texto(reporte, 'Vendedor: 01 · Ana Pérez');
    expect(t).toContain('Clientes por vendedor — 2026-11');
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

  it('no incluye la nota interna sobre el reporte completo del servidor', () => {
    expect(texto(reporte, '')).not.toContain('Reporte completo del servidor');
  });

  it('muestra totales distintos por vendedor y del mes, y la ruta solo en la línea de filtros', () => {
    const dos: ReporteClientesMes = {
      mes: '2026-11', cantidadClientes: 3, cantidadVentas: 4, total: 900000,
      vendedores: [
        {
          codigoVendedor: '01', tipoVendedor: 'V', nombreVendedor: 'Ana', cantidadClientes: 2, cantidadVentas: 3, total: 500000,
          clientes: [
            { codigo: 'C1', rut: '1-9', razon: 'Uno', cantidadVentas: 2, total: 300000,
              ventas: [{ id: 1, fecha: '2026-11-03', monto: 100000 }, { id: 2, fecha: '2026-11-04', monto: 200000 }] },
            { codigo: 'C2', rut: '2-7', razon: 'Dos', cantidadVentas: 1, total: 200000,
              ventas: [{ id: 3, fecha: '2026-11-05', monto: 200000 }] },
          ],
        },
        {
          codigoVendedor: '02', tipoVendedor: 'V', nombreVendedor: 'Beto', cantidadClientes: 1, cantidadVentas: 1, total: 400000,
          clientes: [
            { codigo: 'C3', rut: '3-5', razon: 'Tres', cantidadVentas: 1, total: 400000,
              ventas: [{ id: 4, fecha: '2026-11-06', monto: 400000 }] },
          ],
        },
      ],
    };
    const t = texto(dos, 'Ruta: ZonaSurXYZ');
    expect(t).toContain('3 clientes, 4 ventas');
    expect(t).toContain('$ 900.000');
    expect(t).toContain('$ 500.000');
    expect(t).toContain('$ 400.000');
    expect(t.split('ZonaSurXYZ').length - 1).toBe(1);
    expect(t).toContain('Filtros: Ruta: ZonaSurXYZ');
  });

  it('sanea caracteres fuera de WinAnsi y conserva tildes, eñe y raya', () => {
    const raro: ReporteClientesMes = {
      ...reporte,
      vendedores: [{ ...reporte.vendedores[0], nombreVendedor: 'Ñandú Ω',
        clientes: [{ ...reporte.vendedores[0].clientes[0], razon: 'Café “Ñ” ’ € Ω' }] }],
    };
    const t = texto(raro, 'Cliente: “Ω”');
    expect(t).toContain('Café "Ñ" \' ? ?');
    expect(t).toContain('Ñandú ?');
    expect(t).toContain('Cliente: "?"');
    expect(t).toContain('Clientes por vendedor — 2026-11');
    expect(t).not.toContain('Ω');
  });

  it('tolera nombre de vendedor y razón nulos sin escribir "null"', () => {
    const r: ReporteClientesMes = {
      ...reporte,
      vendedores: [{
        ...reporte.vendedores[0], nombreVendedor: null,
        clientes: [{ ...reporte.vendedores[0].clientes[0], razon: null }]
      }]
    };
    const t = texto(r, '');
    // El PDF trae objetos "null" propios; se revisan solo los textos que arma el documento.
    expect(t).not.toContain('null (');
    expect(t).not.toContain('· null');
    expect(t).toContain('Total del mes');
    expect(sanear(null)).toBe('');
    expect(sanear(undefined)).toBe('');
  });
});
