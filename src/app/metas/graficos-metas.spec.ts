import { COLOR_MARCA_EJE, estiloLeyenda, graficoDiario, graficoMensual, graficoVendedores, textoVendedor } from './graficos-metas';
import { MetaVendedorFila, TableroMeta } from './models/meta.models';

function tablero(parcial: Partial<TableroMeta> = {}): TableroMeta {
  return {
    periodo: '2026-11',
    calculadoEn: '2026-11-06T15:30:00',
    meta: null,
    vendido: 150,
    avance: null,
    cantidadVentas: 3,
    diario: [
      { fecha: '2026-11-01', vendido: 100 },
      { fecha: '2026-11-02', vendido: 0 },
      { fecha: '2026-11-03', vendido: 50 }
    ],
    mensual: [],
    ...parcial
  };
}

describe('graficos-metas', () => {

  it('graficoDiario_acumuladoEsSumaCorrida', () => {
    const config = graficoDiario(tablero());
    expect(config.data.labels).toEqual(['1', '2', '3']);
    expect(config.data.datasets[0].data).toEqual([100, 0, 50]);
    expect(config.data.datasets[1].data).toEqual([100, 100, 150]);
  });

  it('graficoDiario_sinMeta_noAgregaLineaDeMeta', () => {
    expect(graficoDiario(tablero({ meta: null })).data.datasets.length).toBe(2);
    expect(graficoDiario(tablero({ meta: 0 })).data.datasets.length).toBe(2);
  });

  it('graficoDiario_conMeta_lineaConstante', () => {
    const config = graficoDiario(tablero({ meta: 3000 }));
    expect(config.data.datasets.length).toBe(3);
    expect(config.data.datasets[2].data).toEqual([3000, 3000, 3000]);
  });

  it('leyenda_lineaParaSeriesDeLineaYRectanguloParaBarras', () => {
    const item = { text: 'Meta del mes', datasetIndex: 2 };
    expect(estiloLeyenda(item, 'line').pointStyle).toBe('line');
    expect(estiloLeyenda(item, 'bar').pointStyle).toBe('rect');
  });

  it('ejeX_marcaDelMesMasOscura', () => {
    for (const config of [graficoDiario(tablero({})), graficoMensual(tablero({}))]) {
      const ejeX = config.options?.scales?.['x'] as { grid?: { tickColor?: string } } | undefined;
      expect(ejeX?.grid?.tickColor).toBe(COLOR_MARCA_EJE);
    }
  });

  it('leyenda_usaPointStyle', () => {
    const config = graficoDiario(tablero({}));
    const leyenda = config.options?.plugins?.legend?.labels;
    expect(leyenda?.usePointStyle).toBeTrue();
  });

  it('graficoMensual_dosBarrasMetaYVenta_metaNullSinBarra', () => {
    const config = graficoMensual(tablero({
      mensual: [
        { periodo: '2026-09', vendido: 10, meta: 100 },
        { periodo: '2026-10', vendido: 20, meta: null },
        { periodo: '2026-11', vendido: 30, meta: 100 },
        { periodo: '2026-12', vendido: 0, meta: 0 }
      ]
    }));
    const [meta, vendido] = config.data.datasets;
    expect(meta.type).toBe('bar');
    expect(meta.label).toBe('Meta');
    expect(meta.data).toEqual([100, null, 100, null]);
    expect(vendido.type).toBe('bar');
    expect(vendido.label).toBe('Vendido');
    expect(vendido.data).toEqual([10, 20, 30, 0]);
  });

  it('graficoMensual_etiquetasSinTextoEnCurso', () => {
    const config = graficoMensual(tablero({
      mensual: [
        { periodo: '2025-12', vendido: 10, meta: 100 },
        { periodo: '2026-11', vendido: 30, meta: 100 }
      ]
    }));
    const etiquetas = config.data.labels as string[];
    expect(etiquetas[0]).toBe('dic 2025');
    expect(etiquetas[1]).toBe('nov 2026');
  });

  it('graficoDiario_conMeta_lineaDeMetaOcultaHastaQueSeActive', () => {
    const c = graficoDiario(tablero({ meta: 1000 }));
    const meta = c.data.datasets.find(d => d.label === 'Meta del mes') as { hidden?: boolean };
    expect(meta.hidden).toBeTrue();
  });

  describe('graficoVendedores', () => {
    const filas: MetaVendedorFila[] = [
      { codigo: '010', tipo: '0', nombre: 'Jorge', meta: 1000, vendido: 780, avance: 78, cantidadVentas: 41 },
      { codigo: '011', tipo: '0', nombre: null, meta: null, vendido: 300, avance: null, cantidadVentas: 1 }
    ];

    it('dosBarrasPorVendedor_metaYVendido', () => {
      const c = graficoVendedores(filas, () => undefined);
      expect(c.data.labels).toEqual(['Jorge', '011']);
      expect(c.data.datasets.map(d => d.label)).toEqual(['Meta', 'Vendido']);
      expect(c.data.datasets[0].data).toEqual([1000, null]);
      expect(c.data.datasets[1].data).toEqual([780, 300]);
    });

    it('textoSobreLasBarras_avanceYCantidadDeVentas', () => {
      expect(textoVendedor(filas[0])).toEqual(['78,0 %', '41 ventas']);
      expect(textoVendedor(filas[1])).toEqual(['Sin meta', '1 venta']);
    });

    it('incluyeElPluginDeTextoYEspacioArriba', () => {
      const c = graficoVendedores(filas, () => undefined);
      expect(c.plugins?.map(p => p.id)).toEqual(['textoVendedores']);
      expect((c.options!.layout!.padding as { top: number }).top).toBeGreaterThan(0);
    });

    it('clicEnLasBarras_seleccionaAlVendedor', () => {
      const elegido = jasmine.createSpy('elegido');
      const c = graficoVendedores(filas, elegido);
      (c.options!.onClick as unknown as (e: unknown, el: { index: number }[]) => void)({}, [{ index: 1 }]);
      expect(elegido).toHaveBeenCalledWith(filas[1]);
    });

    it('clicFueraDeLasBarras_noSelecciona', () => {
      const elegido = jasmine.createSpy('elegido');
      const c = graficoVendedores(filas, elegido);
      (c.options!.onClick as unknown as (e: unknown, el: { index: number }[]) => void)({}, []);
      expect(elegido).not.toHaveBeenCalled();
    });
  });
});
