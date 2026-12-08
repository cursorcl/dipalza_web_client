import { Chart } from 'chart.js';
import { alternarVendedor, etiquetaMes, graficoMensual } from './grafico-mensual';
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
  it('dosLineasPorVendedor_atendidosYCarteraEnSuColor', () => {
    const c = graficoMensual(series, colorDe);
    const ds = c.data.datasets as any[];
    expect(c.type).toBe('line');
    expect(ds.map(d => d.label)).toEqual(['005 · Ana', '005 · Ana (cartera)', '010', '010 (cartera)']);
    expect(ds[0].data).toEqual([12, 15]);
    expect(ds[1].data).toEqual([40, null]);
    expect(ds[0].borderColor).toBe('#ff0000');
    expect(ds[1].borderColor).toBe('#ff0000');
    expect(ds[2].borderColor).toBe('#00ff00');
  });

  it('atendidosContinuaYCarteraPunteada', () => {
    const ds = graficoMensual(series, colorDe).data.datasets as any[];
    expect(ds[0].borderDash).toBeUndefined();
    expect(ds[1].borderDash).toEqual([6, 4]);
  });

  it('mesSinFoto_dejaHueco', () => {
    const ds = graficoMensual(series, colorDe).data.datasets as any[];
    expect(ds.every(d => d.spanGaps === false)).toBeTrue();
  });

  it('etiquetasMesAnioEnEsCl', () => {
    expect(graficoMensual(series, colorDe).data.labels).toEqual([etiquetaMes('2026-11'), etiquetaMes('2026-12')]);
    expect(etiquetaMes('2026-12')).toMatch(/^dic-26$/);
  });

  it('laLeyendaMuestraSoloUnItemPorVendedor', () => {
    const filtro = (graficoMensual(series, colorDe).options!.plugins!.legend!.labels as any).filter;
    expect(filtro({ datasetIndex: 0 })).toBeTrue();
    expect(filtro({ datasetIndex: 1 })).toBeFalse();
    expect(filtro({ datasetIndex: 2 })).toBeTrue();
  });

  it('sinSeries_noTieneEtiquetasNiLineas', () => {
    const c = graficoMensual([], colorDe);
    expect(c.data.labels).toEqual([]);
    expect(c.data.datasets).toEqual([]);
  });

  it('ejeYComienzaEnCero', () => {
    const y = graficoMensual(series, colorDe).options?.scales?.['y'] as { beginAtZero?: boolean };
    expect(y.beginAtZero).toBeTrue();
  });
});

describe('alternarVendedor', () => {
  it('ocultaYMuestraLasDosLineasDelVendedor', () => {
    const visibles = [true, true, true, true];
    const chart = jasmine.createSpyObj<Chart>('Chart', ['isDatasetVisible', 'setDatasetVisibility', 'update']);
    chart.isDatasetVisible.and.callFake((i: number) => visibles[i]);
    chart.setDatasetVisibility.and.callFake((i: number, v: boolean) => { visibles[i] = v; });

    alternarVendedor(chart, 2);
    expect(visibles).toEqual([true, true, false, false]);
    alternarVendedor(chart, 2);
    expect(visibles).toEqual([true, true, true, true]);
    expect(chart.update).toHaveBeenCalledTimes(2);
  });
});
