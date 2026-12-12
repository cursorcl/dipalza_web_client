import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import Swal, { SweetAlertOptions, SweetAlertResult } from 'sweetalert2';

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
    id: 7, estado, solicitadoPor: 'ana', solicitadoEn: new Date().toISOString(), terminadoEn: null, error: null, ...cambios
  });
  const pendientes = (cambios: Partial<PendientesBalanza> = {}): PendientesBalanza =>
    ({ cambios: [], noCargables: [], ultimaCarga: null, huella: 'abc', ...cambios });
  const texto = (): string => fixture.nativeElement.textContent.replace(/\s+/g, ' ');
  const boton = (): HTMLButtonElement | null => fixture.nativeElement.querySelector('button');

  const iniciar = (p: PendientesBalanza) => {
    balanza.obtenerPendientes.and.returnValue(of(p));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    balanza = jasmine.createSpyObj('BalanzaService', ['obtenerPendientes', 'solicitarCarga']);
    await TestBed.configureTestingModule({
      imports: [CargaBalanzaComponent],
      providers: [{ provide: BalanzaService, useValue: balanza }]
    }).compileComponents();
    fixture = TestBed.createComponent(CargaBalanzaComponent);
    component = fixture.componentInstance;
  });

  it('sin cambios dice que está al día y no ofrece cargar', () => {
    iniciar(pendientes());
    expect(texto()).toContain('La balanza está al día');
    expect(boton()).toBeNull();
  });

  it('cuenta los cambios en singular y plural', () => {
    iniciar(pendientes({ cambios: [cambio('045', 'AGREGAR')] }));
    expect(texto()).toContain('1 cambio sin cargar en la balanza');

    balanza.obtenerPendientes.and.returnValue(of(pendientes({
      cambios: [cambio('045', 'AGREGAR'), cambio('050', 'QUITAR'), cambio('051', 'FOTO')]
    })));
    component.refrescar();
    fixture.detectChanges();
    expect(texto()).toContain('3 cambios sin cargar en la balanza');
  });

  it('la confirmación agrupa los cambios, escapa los nombres y advierte la interrupción', fakeAsync(() => {
    const fire = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: false } as SweetAlertResult);
    iniciar(pendientes({ cambios: [
      cambio('045', 'AGREGAR', 'JAMON <b>'), cambio('050', 'QUITAR'), cambio('051', 'NOMBRE'), cambio('052', 'FOTO')
    ] }));

    boton()!.click();
    flushMicrotasks();

    const html = (fire.calls.mostRecent().args[0] as SweetAlertOptions).html as string;
    expect(html).toContain('JAMON &lt;b&gt;');
    for (const grupo of ['Se agregan (1)', 'Se quitan (1)', 'Cambian de nombre (1)', 'Cambian de foto (1)']) {
      expect(html).toContain(grupo);
    }
    expect(html).toContain('La balanza no se podrá usar por unos 15 segundos. Avise a quien esté pesando.');
    expect(balanza.solicitarCarga).not.toHaveBeenCalled();
  }));

  it('al confirmar solicita, espera consultando cada 5 segundos y se detiene al terminar', fakeAsync(() => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as SweetAlertResult);
    balanza.solicitarCarga.and.returnValue(of(carga('SOLICITADA')));
    iniciar(pendientes({ cambios: [cambio('045', 'AGREGAR')] }));
    balanza.obtenerPendientes.and.returnValue(of(pendientes({
      cambios: [cambio('045', 'AGREGAR')], ultimaCarga: carga('ENTREGADA')
    })));

    boton()!.click();
    flushMicrotasks();
    fixture.detectChanges();
    expect(balanza.solicitarCarga).toHaveBeenCalledOnceWith('abc');
    expect(texto()).toContain('Esperando a la balanza…');
    expect(boton()!.disabled).toBeTrue();

    const antes = balanza.obtenerPendientes.calls.count();
    tick(5000);
    expect(balanza.obtenerPendientes.calls.count()).toBe(antes + 1);

    const terminado = new Date();
    terminado.setHours(15, 4, 0, 0);
    balanza.obtenerPendientes.and.returnValue(of(pendientes({
      ultimaCarga: carga('CARGADA', { terminadoEn: terminado.toISOString() })
    })));
    tick(5000);
    fixture.detectChanges();
    expect(texto()).toContain('Cargado a las 15:04');

    const final = balanza.obtenerPendientes.calls.count();
    tick(20000);
    expect(balanza.obtenerPendientes.calls.count()).toBe(final);
  }));

  it('un corte de red mientras espera no detiene la consulta', fakeAsync(() => {
    iniciar(pendientes({ ultimaCarga: carga('SOLICITADA') }));
    balanza.obtenerPendientes.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    tick(5000);
    const antes = balanza.obtenerPendientes.calls.count();
    tick(5000);
    expect(balanza.obtenerPendientes.calls.count()).toBe(antes + 1);
    fixture.destroy();
    discardPeriodicTasks();
  }));

  it('al cerrar el diálogo deja de consultar', fakeAsync(() => {
    iniciar(pendientes({ ultimaCarga: carga('SOLICITADA') }));
    const antes = balanza.obtenerPendientes.calls.count();
    fixture.destroy();
    tick(20000);
    expect(balanza.obtenerPendientes.calls.count()).toBe(antes);
  }));

  it('explica cómo terminó la última carga', () => {
    const casos: [UltimaCarga, string][] = [
      [carga('ERROR', { error: 'lista vacía' }), 'No se pudo cargar: lista vacía'],
      [carga('VENCIDA'), 'La balanza no respondió. Revise que esté encendida y con red, y vuelva a intentarlo.'],
      [carga('SIN_CONFIRMACION'), 'La balanza recibió la carga, pero no confirmó. Revise su pantalla.'],
      [carga('CARGADA', { terminadoEn: new Date(2026, 0, 5, 9, 7).toISOString() }), 'Cargado el 05-01-2026 a las 09:07']
    ];
    for (const [ultimaCarga, esperado] of casos) {
      balanza.obtenerPendientes.and.returnValue(of(pendientes({ cambios: [cambio('045', 'AGREGAR')], ultimaCarga })));
      component.refrescar();
      fixture.detectChanges();
      expect(texto()).toContain(esperado);
      expect(boton()!.disabled).toBeFalse();
    }
  });

  it('lista los que no se pueden cargar sin bloquear el botón', () => {
    iniciar(pendientes({
      cambios: [cambio('045', 'AGREGAR')],
      noCargables: [{ articulo: '1234', nombre: 'PROVOLONE', motivo: 'El código debe tener 3 dígitos' }]
    }));
    expect(texto()).toContain('1234 - PROVOLONE: El código debe tener 3 dígitos');
    expect(boton()!.disabled).toBeFalse();
  });

  it('si el servidor rechaza la solicitud muestra su motivo y refresca', fakeAsync(() => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as SweetAlertResult);
    balanza.solicitarCarga.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 409, error: { message: 'Los cambios pendientes son otros. Revise la lista y vuelva a confirmar.' }
    })));
    iniciar(pendientes({ cambios: [cambio('045', 'AGREGAR')] }));
    const antes = balanza.obtenerPendientes.calls.count();

    boton()!.click();
    flushMicrotasks();
    fixture.detectChanges();

    expect(texto()).toContain('Los cambios pendientes son otros. Revise la lista y vuelva a confirmar.');
    expect(balanza.obtenerPendientes.calls.count()).toBe(antes + 1);
  }));

  it('si no hay conexión al solicitar lo dice', fakeAsync(() => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as SweetAlertResult);
    balanza.solicitarCarga.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    iniciar(pendientes({ cambios: [cambio('045', 'AGREGAR')] }));
    boton()!.click();
    flushMicrotasks();
    fixture.detectChanges();
    expect(texto()).toContain('No se pudo solicitar la carga.');
  }));

  it('envía la huella de lo que mostró la confirmación, no la de un refresco posterior', async () => {
    let confirmar!: (r: SweetAlertResult) => void;
    spyOn(Swal, 'fire').and.returnValue(new Promise(r => confirmar = r));
    balanza.solicitarCarga.and.returnValue(of(carga('SOLICITADA')));
    iniciar(pendientes({ cambios: [cambio('045', 'AGREGAR')], huella: 'vista' }));
    component.cargar();
    balanza.obtenerPendientes.and.returnValue(of(pendientes({ huella: 'otra' })));
    component.refrescar();
    confirmar({ isConfirmed: true } as SweetAlertResult);
    await fixture.whenStable();
    expect(balanza.solicitarCarga).toHaveBeenCalledOnceWith('vista');
  });

  it('un doble clic no abre dos confirmaciones', () => {
    const fire = spyOn(Swal, 'fire').and.returnValue(new Promise(() => undefined));
    iniciar(pendientes({ cambios: [cambio('045', 'AGREGAR')] }));
    component.cargar();
    component.cargar();
    expect(fire).toHaveBeenCalledTimes(1);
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
