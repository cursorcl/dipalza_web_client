import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { DashboardComponent } from './dashboard.component';
import { DashboardService } from './dashboard.service';
import { DashboardMes } from './models/dashboard.models';
import { formatearPesos } from 'app/metas/formato-metas';

const base: DashboardMes = {
  mes: '2026-12', meta: 80000000, vendido: 62400000, avance: 78, facturasEmitidas: 412, clientesAtendidos: 318
};

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let servicio: jasmine.SpyObj<DashboardService>;

  function crear(respuesta: DashboardMes | 'error' = base) {
    servicio = jasmine.createSpyObj('DashboardService', ['mes']);
    servicio.mes.and.returnValue(respuesta === 'error' ? throwError(() => new Error('x')) : of(respuesta));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: DashboardService, useValue: servicio }]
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

  it('alIniciar_pideElMesActualYNoPermiteMesesFuturos', () => {
    crear();
    expect(servicio.mes).toHaveBeenCalledWith(mesActual());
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

  it('enlaceVerMetas_apuntaAMetas', () => {
    crear();
    const enlace = q('a[href="/metas"]');
    expect(enlace).not.toBeNull();
    expect(enlace!.textContent).toContain('Ver metas');
  });

  it('alCambiarMes_recarga', () => {
    crear();
    const c = fixture.componentInstance;
    c.mes = '2026-10';
    c.alCambiarMes();
    expect(servicio.mes).toHaveBeenCalledWith('2026-10');
  });

  it('errorDeCarga_muestraMensaje', () => {
    crear('error');
    expect(texto()).toContain('No se pudo cargar el dashboard.');
  });
});
