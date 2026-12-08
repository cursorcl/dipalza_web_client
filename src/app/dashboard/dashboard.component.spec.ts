import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { Observable, of, throwError } from 'rxjs';
import { DashboardComponent } from './dashboard.component';
import { DashboardService } from './dashboard.service';
import { DashboardMes } from './models/dashboard.models';
import { MetaService } from 'app/metas/meta.service';
import { MetaVendedorFila, TableroEquipo, TableroMeta } from 'app/metas/models/meta.models';
import { formatearPesos } from 'app/metas/formato-metas';

const base: DashboardMes = {
  mes: '2026-12', meta: 80000000, vendido: 62400000, avance: 78, facturasEmitidas: 412, clientesAtendidos: 318,
  ventaPerdida: 1600, cumplimiento: 99.2, lineasConFaltante: 7
};

function tablero(periodo: string, meta: number | null = 1000): TableroMeta {
  return {
    periodo, calculadoEn: '2026-12-08T10:00:00', meta, vendido: 780, avance: 78, cantidadVentas: 41,
    diario: [{ fecha: `${periodo}-01`, vendido: 100 }], mensual: [{ periodo, vendido: 780, meta }]
  };
}

const filas: MetaVendedorFila[] = [
  { codigo: '010', tipo: '0', nombre: 'Jorge', meta: 1000, vendido: 780, avance: 78, cantidadVentas: 41 },
  { codigo: '011', tipo: '0', nombre: 'José', meta: 1000, vendido: 300, avance: 30, cantidadVentas: 9 }
];
const equipo: TableroEquipo = { equipo: tablero('2026-12'), vendedores: filas };

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let servicio: jasmine.SpyObj<DashboardService>;
  let metas: jasmine.SpyObj<MetaService>;

  function crear(respuesta: DashboardMes | 'error' = base, tableroEquipo: Observable<TableroEquipo> = of(equipo)) {
    servicio = jasmine.createSpyObj('DashboardService', ['mes']);
    servicio.mes.and.returnValue(respuesta === 'error' ? throwError(() => new Error('x')) : of(respuesta));
    metas = jasmine.createSpyObj('MetaService', ['tableroEquipo', 'tableroVendedor']);
    metas.tableroEquipo.and.returnValue(tableroEquipo);
    metas.tableroVendedor.and.callFake((_c: string, _t: string, mes?: string) => of(tablero(mes ?? '2026-12', 500)));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideCharts(withDefaultRegisterables()),
        { provide: DashboardService, useValue: servicio },
        { provide: MetaService, useValue: metas }
      ]
    });
    fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
  }

  const texto = () => fixture.nativeElement.textContent as string;
  const q = (sel: string) => fixture.nativeElement.querySelector(sel) as HTMLElement | null;

  function mesActual(): string {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
  }

  it('alIniciar_pideIndicadoresYMetasDelMesActualYNoPermiteMesesFuturos', () => {
    crear();
    expect(servicio.mes).toHaveBeenCalledWith(mesActual());
    expect(metas.tableroEquipo).toHaveBeenCalledWith(mesActual());
    expect((q('#dashboardMes') as HTMLInputElement).max).toBe(mesActual());
  });

  it('muestraVendidoMetaYPorcentaje', () => {
    crear();
    expect(texto()).toContain(formatearPesos(62400000));
    expect(texto()).toContain(formatearPesos(80000000));
    expect(texto()).toContain('78 %');
    expect(q('.barra-avance')!.style.width).toBe('78%');
  });

  it('avanceSobre100_barraAl100YTextoReal', () => {
    crear({ ...base, avance: 112.5 });
    expect(q('.barra-avance')!.style.width).toBe('100%');
    expect(texto()).toContain('112,5 %');
  });

  it('sinMeta_muestraVendidoYSinMetaSinBarra', () => {
    crear({ ...base, meta: null, avance: null });
    expect(texto()).toContain(formatearPesos(62400000));
    expect(texto()).toContain('Sin meta para este mes');
    expect(q('.barra-avance')).toBeNull();
  });

  it('metaEnCero_seTrataComoSinMeta', () => {
    crear({ ...base, meta: 0, avance: null });
    expect(texto()).toContain('Sin meta para este mes');
    expect(texto()).not.toContain('de ' + formatearPesos(0));
    expect(q('.barra-avance')).toBeNull();
  });

  it('muestraFacturasYClientes', () => {
    crear();
    expect(q('#tarjetaFacturas')!.textContent).toContain('412');
    expect(q('#tarjetaClientes')!.textContent).toContain('318');
  });

  it('vendidoVsMeta_esLaPrimeraTarjetaDeLaFilaDeIndicadores', () => {
    crear();
    const tarjetas = Array.from(fixture.nativeElement.querySelectorAll('.fila-indicadores .card')) as HTMLElement[];
    expect(tarjetas.map(t => t.id)).toEqual(['tarjetaVendido', 'tarjetaFacturas', 'tarjetaClientes', 'tarjetaFaltantes']);
    expect(tarjetas[0].textContent).toContain('Vendido vs Meta');
  });

  it('tarjetaFaltantes_ventaPerdidaCumplimientoYLineas', () => {
    crear();
    const t = q('#tarjetaFaltantes')!.textContent!;
    expect(t).toContain('Faltantes');
    expect(t).toContain(formatearPesos(1600));
    expect(t).toContain('99,2 %');
    expect(t).toContain('7 líneas');
  });

  it('tarjetaFaltantes_sinPedidos_sinCumplimiento', () => {
    crear({ ...base, ventaPerdida: 0, cumplimiento: null, lineasConFaltante: 0 });
    const t = q('#tarjetaFaltantes')!.textContent!;
    expect(t).toContain('Sin pedidos en el mes');
    expect(t).not.toContain('líneas');
  });

  it('elPorcentajeDeAvanceSeVeSobreLaBarra', () => {
    crear();
    const pct = q('#tarjetaVendido .porcentaje')!;
    expect(pct.textContent).toContain('78 %');
    expect(getComputedStyle(pct).color).toBe('rgb(255, 255, 255)');
    expect(parseFloat(getComputedStyle(pct).fontSize)).toBeGreaterThanOrEqual(20);
    expect(getComputedStyle(q('#tarjetaVendido .progress')!).height).not.toBe('0px');
    // Pista bien oscura bajo la barra blanca, para que el avance se distinga sobre el naranjo.
    expect(getComputedStyle(q('#tarjetaVendido .progress')!).backgroundColor).toBe('rgba(0, 0, 0, 0.55)');
    // Barra de avance verde brillante (no blanca): resalta sobre la pista oscura y el fondo naranjo.
    expect(getComputedStyle(q('#tarjetaVendido .barra-avance')!).backgroundColor).toBe('rgb(74, 222, 128)');
  });

  it('laMetaSeVeMasGrandeQueElTextoNormal', () => {
    crear();
    expect(parseFloat(getComputedStyle(q('#tarjetaVendido .de-meta')!).fontSize)).toBeGreaterThanOrEqual(18);
  });

  it('metasPorVendedor_vaAlFinalDeLaPagina', () => {
    crear();
    const tarjetas = Array.from(fixture.nativeElement.querySelectorAll('.card')) as HTMLElement[];
    expect(tarjetas[tarjetas.length - 1].id).toBe('graficoVendedores');
  });

  it('yaNoHayEnlaceAMetas', () => {
    crear();
    expect(q('a[href="/metas"]')).toBeNull();
  });

  it('graficoPorVendedor_conMetaYVendidoDeCadaUno', () => {
    crear();
    const c = fixture.componentInstance;
    expect(c.configVendedores?.data.labels).toEqual(['Jorge', 'José']);
    expect(q('#graficoVendedores canvas')).not.toBeNull();
  });

  it('sinVendedores_muestraMensaje', () => {
    crear(base, of({ equipo: tablero('2026-12'), vendedores: [] }));
    expect(texto()).toContain('No hay vendedores con meta o ventas en este mes.');
  });

  it('graficosDiarioYMensual_delEquipoPorDefecto', () => {
    crear();
    const c = fixture.componentInstance;
    expect(c.tableroGraficos).toBe(equipo.equipo);
    expect(c.configDiario).not.toBeNull();
    expect(c.configMensual).not.toBeNull();
  });

  it('elegirVendedor_cargaSuTableroDelMesYVerTodosVuelveAlEquipo', () => {
    crear();
    const c = fixture.componentInstance;
    c.mes = '2026-10';
    c.alCambiarMes();
    c.seleccionar(filas[1]);
    fixture.detectChanges();
    expect(metas.tableroVendedor).toHaveBeenCalledWith('011', '0', '2026-10');
    expect(c.tableroGraficos?.meta).toBe(500);
    expect(texto()).toContain('José');
    (q('#verTodos') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(c.seleccionado).toBeNull();
    expect(q('#verTodos')).toBeNull();
  });

  it('selectorDeVendedor_permiteElegirSinElGrafico', () => {
    crear();
    const select = q('#dashboardVendedor') as HTMLSelectElement;
    expect(select.options.length).toBe(3);
    select.value = select.options[1].value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.componentInstance.seleccionado?.codigo).toBe('010');
  });

  it('alCambiarMes_recargaTodoYElVendedorElegido', () => {
    crear();
    const c = fixture.componentInstance;
    c.seleccionar(filas[0]);
    c.mes = '2026-11';
    c.alCambiarMes();
    expect(servicio.mes).toHaveBeenCalledWith('2026-11');
    expect(metas.tableroEquipo).toHaveBeenCalledWith('2026-11');
    expect(metas.tableroVendedor).toHaveBeenCalledWith('010', '0', '2026-11');
  });

  it('errorDeCarga_muestraMensaje', () => {
    crear('error');
    expect(texto()).toContain('No se pudo cargar el dashboard.');
  });

  it('errorDeMetas_muestraMensajeYConservaLosIndicadores', () => {
    crear(base, throwError(() => new Error('x')));
    expect(texto()).toContain('No se pudieron cargar las metas.');
    expect(q('#tarjetaFacturas')!.textContent).toContain('412');
  });
});
