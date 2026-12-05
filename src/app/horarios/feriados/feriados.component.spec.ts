import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Subject, of, throwError } from 'rxjs';
import Swal from 'sweetalert2';

import { FeriadoDialogoComponent } from '../feriado-dialogo/feriado-dialogo.component';
import { HorariosService } from '../horarios.service';
import { Feriado } from '../models/horarios.models';
import { esperarTabla, escribirBusqueda } from '../tabla-testing.spec';
import { FeriadosComponent } from './feriados.component';

describe('FeriadosComponent', () => {
  let fixture: ComponentFixture<FeriadosComponent>;
  let component: FeriadosComponent;
  let servicio: jasmine.SpyObj<HorariosService>;
  let swal: jasmine.Spy;
  let modales: jasmine.SpyObj<NgbModal>;
  const anioActual = new Date().getFullYear();

  const feriados: Feriado[] = [
    { fecha: `${anioActual}-12-25`, descripcion: 'Navidad', origen: 'IMPORTADO' },
    { fecha: `${anioActual}-05-01`, descripcion: 'Día del trabajo', origen: 'MANUAL' }
  ];

  beforeEach(async () => {
    servicio = jasmine.createSpyObj<HorariosService>('HorariosService', [
      'listarFeriados', 'guardarFeriado', 'quitarFeriado', 'importarFeriados'
    ]);
    servicio.listarFeriados.and.returnValue(of(feriados));
    servicio.guardarFeriado.and.returnValue(of(feriados[0]));
    servicio.quitarFeriado.and.returnValue(of(undefined));
    swal = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as never);
    modales = jasmine.createSpyObj<NgbModal>('NgbModal', ['open']);

    await TestBed.configureTestingModule({
      imports: [FeriadosComponent],
      providers: [
        { provide: HorariosService, useValue: servicio },
        { provide: NgbModal, useValue: modales }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(FeriadosComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function ultimoToast(): { icon?: string; title?: string } {
    return swal.calls.mostRecent().args[0] as { icon?: string; title?: string };
  }

  it('lista_delAnioSeleccionado', async () => {
    expect(servicio.listarFeriados).toHaveBeenCalledWith(anioActual);
    await esperarTabla(fixture);
    const filas = fixture.nativeElement.querySelectorAll('datatable-body-row');
    expect(filas.length).toBe(2);
    expect(filas[0].textContent).toContain(`25-12-${anioActual}`);
    expect(filas[0].textContent).toContain('Navidad');
    expect(filas[0].textContent).toContain('Importado');
    expect(filas[1].textContent).toContain('Manual');
  });

  it('filtro_buscar_reduceFilas', () => {
    escribirBusqueda(fixture, '#buscarFeriados', 'navi');
    expect(component.rows.length).toBe(1);
    expect(component.rows[0].descripcion).toBe('Navidad');
    expect(component.feriados.length).toBe(2);
    escribirBusqueda(fixture, '#buscarFeriados', '');
    expect(component.rows.length).toBe(2);
  });

  it('filtro_reiniciaPagina', () => {
    component.table!.offset = 3;
    escribirBusqueda(fixture, '#buscarFeriados', 'navi');
    expect(component.table!.offset).toBe(0);
  });

  it('cambiarAnio_recarga', () => {
    servicio.listarFeriados.calls.reset();
    component.cambiarAnio(anioActual + 1);
    expect(component.anio).toBe(anioActual + 1);
    expect(servicio.listarFeriados).toHaveBeenCalledOnceWith(anioActual + 1);
  });

  it('cambiarAnioRapido_respuestaViejaNoPisa', () => {
    const viejo = new Subject<Feriado[]>();
    const nuevo = new Subject<Feriado[]>();
    servicio.listarFeriados.and.returnValues(viejo, nuevo);
    component.cambiarAnio(anioActual + 1);
    component.cambiarAnio(anioActual + 2);
    const delNuevo: Feriado[] = [{ fecha: `${anioActual + 2}-01-01`, descripcion: 'Año Nuevo', origen: 'IMPORTADO' }];
    nuevo.next(delNuevo);
    viejo.next([{ fecha: `${anioActual + 1}-01-01`, descripcion: 'Viejo', origen: 'MANUAL' }]);
    expect(component.feriados).toEqual(delNuevo);
  });

  function abrirDialogo(resultado: Promise<Feriado>): void {
    modales.open.and.returnValue({ componentInstance: {}, result: resultado } as never);
  }

  it('agregar_abreDialogo', () => {
    abrirDialogo(new Promise<Feriado>(() => undefined));
    component.agregar();
    expect(modales.open).toHaveBeenCalledTimes(1);
    expect(modales.open.calls.first().args[0]).toBe(FeriadoDialogoComponent);
    expect(modales.open.calls.first().args[1]).toEqual(jasmine.objectContaining({ backdrop: 'static', keyboard: false }));
  });

  it('agregar_botonAbreDialogo', () => {
    abrirDialogo(new Promise<Feriado>(() => undefined));
    const boton = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(b => b.textContent!.includes('Agregar feriado'))!;
    boton.click();
    expect(modales.open).toHaveBeenCalledTimes(1);
  });

  it('cerradoConResultado_recarga', async () => {
    abrirDialogo(Promise.resolve({ fecha: `${anioActual}-06-01`, descripcion: 'Local', origen: 'MANUAL' }));
    servicio.listarFeriados.calls.reset();
    component.agregar();
    await fixture.whenStable();
    expect(servicio.listarFeriados).toHaveBeenCalledOnceWith(anioActual);
  });

  it('cerradoConResultado_fechaDeOtroAnio_cambiaAlAnioDeLaFecha', async () => {
    abrirDialogo(Promise.resolve({ fecha: `${anioActual + 3}-01-01`, descripcion: 'Año nuevo', origen: 'MANUAL' }));
    servicio.listarFeriados.calls.reset();
    component.agregar();
    await fixture.whenStable();
    expect(component.anio).toBe(anioActual + 3);
    expect(component.anios).toContain(anioActual + 3);
    expect(servicio.listarFeriados).toHaveBeenCalledOnceWith(anioActual + 3);
  });

  it('descartado_noRecarga', async () => {
    abrirDialogo(Promise.reject(undefined));
    servicio.listarFeriados.calls.reset();
    component.agregar();
    await fixture.whenStable();
    expect(servicio.listarFeriados).not.toHaveBeenCalled();
  });

  it('importar_agregados_muestraCantidad', () => {
    servicio.importarFeriados.and.returnValue(of(3));
    servicio.listarFeriados.calls.reset();
    component.importar();
    expect(servicio.importarFeriados).toHaveBeenCalledWith(anioActual);
    expect(ultimoToast().icon).toBe('success');
    expect(ultimoToast().title).toBe('Se agregaron 3 feriados.');
    expect(servicio.listarFeriados).toHaveBeenCalledTimes(1);
  });

  it('importar_uno_usaSingular', () => {
    servicio.importarFeriados.and.returnValue(of(1));
    component.importar();
    expect(ultimoToast().title).toBe('Se agregó 1 feriado.');
  });

  it('importar_aviso_usaElAnioCapturadoAlIniciar', () => {
    const resp = new Subject<number>();
    servicio.importarFeriados.and.returnValue(resp);
    component.importar();
    component.anio = anioActual + 1;
    resp.next(0);
    expect(ultimoToast().title).toBe(`No había feriados nuevos para ${anioActual}.`);
  });

  it('importar_ocupado_deshabilitaSelectDeAnio', async () => {
    servicio.importarFeriados.and.returnValue(new Subject<number>());
    component.importar();
    fixture.detectChanges();
    await fixture.whenStable();
    expect((fixture.nativeElement.querySelector('#anioFeriados') as HTMLSelectElement).disabled).toBeTrue();
  });

  it('cargar_conError_vaciaLaLista', () => {
    expect(component.feriados.length).toBeGreaterThan(0);
    servicio.listarFeriados.and.returnValue(throwError(() => ({ error: { message: 'Falla' } })));
    component.cambiarAnio(anioActual);
    expect(component.feriados).toEqual([]);
  });

  it('importar_cero_muestraAviso', () => {
    servicio.importarFeriados.and.returnValue(of(0));
    servicio.listarFeriados.calls.reset();
    component.importar();
    expect(ultimoToast().icon).toBe('warning');
    expect(ultimoToast().title).toBe(`No había feriados nuevos para ${anioActual}.`);
    expect(servicio.listarFeriados).toHaveBeenCalledTimes(1);
  });

  it('importar_502_muestraMensajeServer', () => {
    servicio.importarFeriados.and.returnValue(
      throwError(() => ({ status: 502, error: { message: 'API de feriados no disponible' } })));
    servicio.listarFeriados.calls.reset();
    component.importar();
    expect(servicio.listarFeriados).not.toHaveBeenCalled();
    expect(ultimoToast().icon).toBe('error');
    expect(ultimoToast().title).toBe('API de feriados no disponible');
  });

  it('quitar_confirmado_llamaYRecarga', async () => {
    servicio.listarFeriados.calls.reset();
    await component.quitar(feriados[0]);
    const cfg = swal.calls.first().args[0] as { title?: string };
    expect(cfg.title).toBe(`¿Quitar el feriado del 25-12-${anioActual}? Los vendedores podrán trabajar ese día y la importación automática no lo volverá a agregar.`);
    expect(servicio.quitarFeriado).toHaveBeenCalledOnceWith(`${anioActual}-12-25`);
    expect(servicio.listarFeriados).toHaveBeenCalledTimes(1);
  });

  it('quitar_cancelado_noLlama', async () => {
    swal.and.resolveTo({ isConfirmed: false } as never);
    await component.quitar(feriados[0]);
    expect(servicio.quitarFeriado).not.toHaveBeenCalled();
  });
});
