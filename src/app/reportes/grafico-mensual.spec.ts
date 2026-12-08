import { conAtendidos, porcentajeAtendido, textoTope, topesDeBarras, etiquetaMes, etiquetaTooltip, graficoMensual, sinAtender, transparentar } from './grafico-mensual';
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
    expect(label({ datasetIndex: 0, dataIndex: 0 }))
      .toEqual(['005 · Ana', 'Atendidos: 12 (30%)', 'Cartera: 40 clientes']);
  });

  it('mesSinFoto_diceSinRegistro', () => {
    expect(etiquetaTooltip('005 · Ana', 15, null)).toEqual(['005 · Ana', 'Atendidos: 15', 'Cartera: sin registro']);
  });
});

describe('graficoMensual con cartera apilada', () => {
  it('sinCartera_unaBarraPorVendedor', () => {
    expect(graficoMensual(series, colorDe).data.datasets.length).toBe(2);
  });

  it('conCartera_apilaElRestoDeLaCarteraSobreLosAtendidosDelMismoVendedor', () => {
    const c = graficoMensual(series, colorDe, true);
    const ds = c.data.datasets as any[];
    expect(ds.map(d => d.label)).toEqual(['005 · Ana', '005 · Ana (sin atender)', '010', '010 (sin atender)']);
    expect(ds.map(d => d.stack)).toEqual(['005', '005', '010', '010']);
    expect(ds[1].data).toEqual([28, null]);
    expect(ds[3].data).toEqual([9, 7]);
    expect(ds[1].backgroundColor).toBe('#ff00004d');
    expect((c.options!.scales as any).y.stacked).toBeTrue();
    expect((c.options!.scales as any).x.stacked).toBeTrue();
  });

  it('conCartera_elTooltipDeLaParteSinAtenderMuestraElMismoDetalle', () => {
    const label = (graficoMensual(series, colorDe, true).options!.plugins!.tooltip!.callbacks as any).label;
    expect(label({ datasetIndex: 3, dataIndex: 1 })).toEqual(['010', 'Atendidos: 3 (30%)', 'Cartera: 10 clientes']);
  });
});

describe('sinAtender y transparentar', () => {
  it('sinAtender_nuncaNegativoYNullSinFoto', () => {
    expect(sinAtender(10, 3)).toBe(7);
    expect(sinAtender(2, 5)).toBe(0);
    expect(sinAtender(null, 5)).toBeNull();
  });

  it('transparentar_hexYHsl', () => {
    expect(transparentar('#112233')).toBe('#1122334d');
    expect(transparentar('hsl(36, 70%, 50%)')).toBe('hsla(36, 70%, 50%, 0.3)');
    expect(transparentar('red')).toBe('red');
  });
});

describe('números sobre las barras', () => {
  it('elGraficoIncluyeElPluginYEspacioArriba', () => {
    const c = graficoMensual(series, colorDe);
    expect(c.plugins?.length).toBe(1);
    expect(c.plugins![0].id).toBe('etiquetasSobreBarras');
    expect((c.options!.layout!.padding as any).top).toBeGreaterThan(0);
  });

  it('sinCartera_elTopeEsLosAtendidosYOmiteLosCeros', () => {
    const ds = graficoMensual(series, colorDe).data.datasets as any[];
    const topes = topesDeBarras(ds, () => true);
    expect(topes.map(t => [t.pila, t.indice, t.total])).toEqual([['005', 0, 12], ['005', 1, 15], ['010', 1, 3]]);
  });

  it('conCartera_elTopeEsLaCarteraYSinFotoQuedaLosAtendidos', () => {
    const ds = graficoMensual(series, colorDe, true).data.datasets as any[];
    const topes = topesDeBarras(ds, () => true);
    expect(topes.map(t => [t.pila, t.indice, t.total])).toEqual([['005', 0, 40], ['005', 1, 15], ['010', 0, 9], ['010', 1, 10]]);
  });

  it('noSumaLosDatasetsOcultos', () => {
    const ds = graficoMensual(series, colorDe, true).data.datasets as any[];
    const topes = topesDeBarras(ds, i => i % 2 === 0);
    expect(topes.find(t => t.pila === '005' && t.indice === 0)?.total).toBe(12);
  });
});

describe('texto del tope con cartera', () => {
  it('porcentajeAtendido_conDecimalBajo10YEnteroDesde10', () => {
    expect(porcentajeAtendido(12, 607)).toBe('2,0%');
    expect(porcentajeAtendido(43, 625)).toBe('6,9%');
    expect(porcentajeAtendido(12, 40)).toBe('30%');
    expect(porcentajeAtendido(5, 0)).toBeNull();
    expect(porcentajeAtendido(5, null)).toBeNull();
  });

  it('conCartera_dosNumerosYPorcentaje', () => {
    expect(textoTope(12, 607, true)).toEqual(['12 / 607', '2,0%']);
  });

  it('sinMostrarCartera_atendidosYPorcentaje', () => {
    expect(textoTope(12, 607, false)).toEqual(['12', '2,0%']);
  });

  it('sinFotoOCarteraCero_soloAtendidos', () => {
    expect(textoTope(15, null, false)).toEqual(['15']);
    expect(textoTope(15, null, true)).toEqual(['15']);
    expect(textoTope(3, 0, true)).toEqual(['3']);
  });
});
