import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, tick } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';

import { CambioBalanza, EstadoCarga, PendientesBalanza, UltimaCarga } from 'app/ventas/models/model';
import { BalanzaService } from '../balanza.service';
import { CargaBalanzaComponent } from './carga-balanza.component';

describe('CargaBalanzaComponent', () => {
  let component: CargaBalanzaComponent;
  let fixture: ComponentFixture<CargaBalanzaComponent>;
  let balanza: jasmine.SpyObj<BalanzaService>;

  const cambio = (articulo: string, tipo: CambioBalanza['tipo'], nombre = 'QUESO ' + articulo): CambioBalanza =>
    ({ articulo, nombre, tipo });
  const carga = (estado: EstadoCarga, cambios: Partial<UltimaCarga> = {}): UltimaCarga => ({
    id: 7, estado, solicitadoPor: 'automático', solicitadoEn: new Date().toISOString(), terminadoEn: null, error: null, ...cambios
  });
  const pendientes = (cambios: Partial<PendientesBalanza> = {}): PendientesBalanza =>
    ({ cambios: [], noCargables: [], ultimaCarga: null, conectada: true, ultimaConsulta: new Date().toISOString(), ...cambios });
  const texto = (): string => fixture.nativeElement.textContent.replace(/\s+/g, ' ');
  const hoyA = (h: number, m: number): string => new Date(new Date().setHours(h, m, 0, 0)).toISOString();

  const iniciar = (p: PendientesBalanza) => {
    balanza.obtenerPendientes.and.returnValue(of(p));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    balanza = jasmine.createSpyObj('BalanzaService', ['obtenerPendientes']);
    await TestBed.configureTestingModule({
      imports: [CargaBalanzaComponent],
      providers: [{ provide: BalanzaService, useValue: balanza }]
    }).compileComponents();
    fixture = TestBed.createComponent(CargaBalanzaComponent);
    component = fixture.componentInstance;
  });

  it('sin cambios dice que está al día y cuándo se actualizó', () => {
    iniciar(pendientes({ ultimaCarga: carga('CARGADA', { terminadoEn: hoyA(15, 4) }) }));
    expect(texto()).toContain('La balanza está al día');
    expect(texto()).toContain('Actualizada a las 15:04');
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('muestra la fecha si la última actualización no fue hoy', () => {
    iniciar(pendientes({ ultimaCarga: carga('CARGADA', { terminadoEn: new Date(2026, 0, 5, 9, 7).toISOString() }) }));
    expect(texto()).toContain('Actualizada el 05-01-2026 a las 09:07');
  });

  it('con cambios dice cuántos van en camino', () => {
    iniciar(pendientes({ cambios: [cambio('045', 'AGREGAR')] }));
    expect(texto()).toContain('1 cambio en camino a la balanza');

    balanza.obtenerPendientes.and.returnValue(of(pendientes({ cambios: [cambio('045', 'AGREGAR'), cambio('050', 'QUITAR')] })));
    component.refrescar();
    fixture.detectChanges();
    expect(texto()).toContain('2 cambios en camino a la balanza');
    expect(texto()).toContain('Se verán en uno o dos minutos, sin interrumpir a quien esté pesando.');
  });

  it('consulta cada 5 segundos hasta que los cambios llegan', fakeAsync(() => {
    iniciar(pendientes({ cambios: [cambio('045', 'AGREGAR')] }));
    tick(5000);
    expect(balanza.obtenerPendientes.calls.count()).toBe(2);

    balanza.obtenerPendientes.and.returnValue(of(pendientes()));
    tick(5000);
    fixture.detectChanges();
    expect(texto()).toContain('La balanza está al día');
    tick(20000);
    expect(balanza.obtenerPendientes.calls.count()).toBe(3);
  }));

  it('un corte de red mientras espera no detiene la consulta', fakeAsync(() => {
    iniciar(pendientes({ cambios: [cambio('045', 'AGREGAR')] }));
    balanza.obtenerPendientes.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    tick(5000);
    const antes = balanza.obtenerPendientes.calls.count();
    tick(5000);
    expect(balanza.obtenerPendientes.calls.count()).toBe(antes + 1);
    fixture.destroy();
    discardPeriodicTasks();
  }));

  it('al cerrar el diálogo deja de consultar', fakeAsync(() => {
    iniciar(pendientes({ cambios: [cambio('045', 'AGREGAR')] }));
    fixture.destroy();
    tick(20000);
    expect(balanza.obtenerPendientes.calls.count()).toBe(1);
  }));

  it('si la balanza no está consultando, dice desde cuándo y qué revisar', () => {
    iniciar(pendientes({ cambios: [cambio('045', 'AGREGAR')], conectada: false, ultimaConsulta: hoyA(15, 4) }));
    expect(texto()).toContain('1 cambio pendiente');
    expect(texto()).toContain('La balanza no responde desde las 15:04. Revise que esté encendida y con red: se actualizará sola.');
    expect(texto()).not.toContain('en camino');
  });

  it('si nunca ha consultado, no inventa una hora', () => {
    iniciar(pendientes({ conectada: false, ultimaConsulta: null }));
    expect(texto()).toContain('La balanza no se ha conectado. Revise que esté encendida y con red: se actualizará sola.');
  });

  it('si la última carga falló y quedan cambios, explica el motivo', () => {
    const casos: [UltimaCarga, string][] = [
      [carga('ERROR', { error: 'lista vacía' }), 'No se pudo actualizar la balanza: lista vacía. Se volverá a intentar en 10 minutos.'],
      [carga('SIN_CONFIRMACION'), 'La balanza recibió los cambios, pero no confirmó. Se volverá a intentar en 10 minutos.']
    ];
    for (const [ultimaCarga, esperado] of casos) {
      balanza.obtenerPendientes.and.returnValue(of(pendientes({ cambios: [cambio('045', 'AGREGAR')], ultimaCarga })));
      component.refrescar();
      fixture.detectChanges();
      expect(texto()).toContain(esperado);
    }
    balanza.obtenerPendientes.and.returnValue(of(pendientes({ ultimaCarga: carga('ERROR', { error: 'x' }) })));
    component.refrescar();
    fixture.detectChanges();
    expect(texto()).not.toContain('No se pudo');
  });

  it('lista los que no se pueden cargar', () => {
    iniciar(pendientes({ noCargables: [{ articulo: '1234', nombre: 'PROVOLONE', motivo: 'El código debe tener 3 dígitos' }] }));
    expect(texto()).toContain('1234 - PROVOLONE: El código debe tener 3 dígitos');
  });

  it('si llega tarde una respuesta vieja, gana la última consulta', () => {
    const vieja = new Subject<PendientesBalanza>();
    balanza.obtenerPendientes.and.returnValue(vieja);
    fixture.detectChanges();
    balanza.obtenerPendientes.and.returnValue(of(pendientes()));
    component.refrescar();
    vieja.next(pendientes({ cambios: [cambio('045', 'AGREGAR')] }));
    fixture.detectChanges();
    expect(texto()).toContain('La balanza está al día');
  });

  it('si falla la consulta lo dice sin lanzar errores', () => {
    balanza.obtenerPendientes.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    fixture.detectChanges();
    expect(texto()).toContain('No se pudo consultar el estado de la balanza.');
  });
});
