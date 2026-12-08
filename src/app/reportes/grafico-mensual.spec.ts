import { conAtendidos, etiquetaMes, etiquetaTooltip, graficoMensual } from './grafico-mensual';
import { SerieMensualVendedor } from './models/reporte-clientes.models';

const series: SerieMensualVendedor[] = [
  {
    codigoVendedor: '005', tipoVendedor: '0', nombreVendedor: 'Ana',
    puntos: [{ mes: '2026-11', cartera: 40, atendidos: 12 }, { mes: '2026-12', cartera: null, atendidos: 15 }]
  },
  {
    codigoVendedor: '010', tipoVendedor: '0', nombreVendedor: '',
    puntos: [{ mes: '2026-11', cartera: 9, atendidos: 0 }, { mes: '2026-12', cartera: 10, atendidos: 3 }]
  }
];
const colores: Record<string, string> = { '005': '#ff0000', '010': '#00ff00' };
const colorDe = (s: SerieMensualVendedor) => colores[s.codigoVendedor];

describe('graficoMensual', () => {
  it('unaSerieDeBarrasPorVendedorConSusAtendidosYSuColor', () => {
    const c = graficoMensual(series, colorDe);
    const ds = c.data.datasets as any[];
    expect(c.type).toBe('bar');
    expect(ds.map(d => d.label)).toEqual(['005 · Ana', '010']);
    expect(ds[0].data).toEqual([12, 15]);
    expect(ds[1].data).toEqual([0, 3]);
    expect(ds[0].backgroundColor).toBe('#ff0000');
    expect(ds[1].backgroundColor).toBe('#00ff00');
  });

  it('sinLeyendaEnElGrafico', () => {
    expect(graficoMensual(series, colorDe).options!.plugins!.legend!.display).toBeFalse();
  });

  it('etiquetasMesAnioEnEsCl', () => {
    expect(graficoMensual(series, colorDe).data.labels).toEqual([etiquetaMes('2026-11'), etiquetaMes('2026-12')]);
    expect(etiquetaMes('2026-12')).toMatch(/^dic-26$/);
  });

  it('sinSeries_noTieneEtiquetasNiBarras', () => {
    const c = graficoMensual([], colorDe);
    expect(c.data.labels).toEqual([]);
    expect(c.data.datasets).toEqual([]);
  });

  it('ejeYComienzaEnCero', () => {
    const y = graficoMensual(series, colorDe).options?.scales?.['y'] as { beginAtZero?: boolean };
    expect(y.beginAtZero).toBeTrue();
  });
});

describe('conAtendidos', () => {
  it('descartaVendedoresSinAtendidosEnElRango', () => {
    const soloCartera: SerieMensualVendedor = {
      codigoVendedor: '003', tipoVendedor: '0', nombreVendedor: 'Oficina', puntos: [{ mes: '2026-12', cartera: 48, atendidos: 0 }]
    };
    expect(conAtendidos([...series, soloCartera]).map(s => s.codigoVendedor)).toEqual(['005', '010']);
  });
});

describe('tooltip de la barra', () => {
  it('muestraAtendidosYCarteraDelMes', () => {
    const label = (graficoMensual(series, colorDe).options!.plugins!.tooltip!.callbacks as any).label;
    expect(label({ dataset: { label: '005 · Ana' }, parsed: { y: 12 }, datasetIndex: 0, dataIndex: 0 }))
      .toEqual(['005 · Ana', 'Atendidos: 12', 'Cartera: 40 clientes']);
  });

  it('mesSinFoto_diceSinRegistro', () => {
    expect(etiquetaTooltip('005 · Ana', 15, null)).toEqual(['005 · Ana', 'Atendidos: 15', 'Cartera: sin registro']);
  });
});
