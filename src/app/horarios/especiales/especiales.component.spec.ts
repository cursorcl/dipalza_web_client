import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Subject, of, throwError } from 'rxjs';
import Swal from 'sweetalert2';

import { EspecialDialogoComponent } from '../especial-dialogo/especial-dialogo.component';
import { HorariosService } from '../horarios.service';
import { HorarioEspecial, HorarioVendedorFila } from '../models/horarios.models';
import { esperarTabla, escribirBusqueda } from '../tabla-testing.spec';
import { EspecialesComponent } from './especiales.component';

describe('EspecialesComponent', () => {
  let fixture: ComponentFixture<EspecialesComponent>;
  let component: EspecialesComponent;
  let servicio: jasmine.SpyObj<HorariosService>;
  let swal: jasmine.Spy;
  let modales: jasmine.SpyObj<NgbModal>;

  const vendedores: HorarioVendedorFila[] = [
    { codigo: '001', tipo: 'V', nombre: 'Ana Pérez', usaBase: true, minutosSemana: 2520 },
    { codigo: '002', tipo: 'V', nombre: 'Luis Soto', usaBase: false, minutosSemana: 2400 }
  ];
  const especiales: HorarioEspecial[] = [
    { codigo: '001', tipo: 'V', fecha: '2026-12-10', trabaja: true, entrada: '09:00', salida: '14:00', motivo: 'Trámite' },
    { codigo: '002', tipo: 'V', fecha: '2026-12-11', trabaja: false, entrada: null, salida: null, motivo: null }
  ];

  function pad(n: number): string {
    return n.toString().padStart(2, '0');
  }
  function fechaLocal(d: Date): string {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function crear(): void {
    fixture = TestBed.createComponent(EspecialesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    servicio = jasmine.createSpyObj<HorariosService>('HorariosService', [
      'listarEspeciales', 'guardarEspecial', 'quitarEspecial', 'listarVendedores'
    ]);
    servicio.listarVendedores.and.returnValue(of(vendedores));
    servicio.listarEspeciales.and.returnValue(of(especiales));
    servicio.guardarEspecial.and.callFake(e => of(e));
    servicio.quitarEspecial.and.returnValue(of(undefined));
    swal = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as never);
    modales = jasmine.createSpyObj<NgbModal>('NgbModal', ['open']);

    await TestBed.configureTestingModule({
      imports: [EspecialesComponent],
      providers: [
        { provide: HorariosService, useValue: servicio },
        { provide: NgbModal, useValue: modales }
      ]
    }).compileComponents();
  });

  afterEach(() => jasmine.clock().uninstall());

  it('lista_rangoPorDefecto30Dias', async () => {
    crear();
    const hoy = new Date();
    const mas30 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 30);
    expect(servicio.listarEspeciales).toHaveBeenCalledOnceWith(fechaLocal(hoy), fechaLocal(mas30), undefined, undefined);
    await esperarTabla(fixture);
    const filas = fixture.nativeElement.querySelectorAll('datatable-body-row');
    expect(filas.length).toBe(2);
    expect(filas[0].textContent).toContain('10-12-2026');
    expect(filas[0].textContent).toContain('Ana Pérez');
    expect(filas[0].textContent).toContain('09:00–14:00');
    expect(filas[0].textContent).toContain('Trámite');
    expect(filas[1].textContent).toContain('No trabaja');
  });

  it('filtro_buscar_reduceFilas', () => {
    crear();
    expect(component.rows.length).toBe(2);
    escribirBusqueda(fixture, '#buscarEspeciales', 'trám');
    expect(component.rows.length).toBe(1);
    expect(component.rows[0].motivo).toBe('Trámite');
    escribirBusqueda(fixture, '#buscarEspeciales', 'ana');
    expect(component.rows.length).toBe(1);
    escribirBusqueda(fixture, '#buscarEspeciales', 'zzz');
    expect(component.rows.length).toBe(0);
    expect(component.especiales.length).toBe(2);
  });

  it('filtro_reiniciaPagina', () => {
    crear();
    component.table!.offset = 3;
    escribirBusqueda(fixture, '#buscarEspeciales', 'ana');
    expect(component.table!.offset).toBe(0);
  });

  it('rangoPorDefecto_usaFechaLocalNoUtc', () => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 11, 2, 22, 30));
    crear();
    expect(component.desde).toBe('2026-12-02');
    expect(component.hasta).toBe('2027-01-01');
  });

  it('filtroVendedor_enviaCodigoYTipo', () => {
    crear();
    servicio.listarEspeciales.calls.reset();
    component.cambiarVendedorFiltro(vendedores[1]);
    expect(servicio.listarEspeciales).toHaveBeenCalledOnceWith(component.desde, component.hasta, '002', 'V');
  });

  it('filtroTodos_noEnviaCodigo', () => {
    crear();
    component.cambiarVendedorFiltro(vendedores[1]);
    servicio.listarEspeciales.calls.reset();
    component.cambiarVendedorFiltro(null);
    expect(servicio.listarEspeciales).toHaveBeenCalledOnceWith(component.desde, component.hasta, undefined, undefined);
  });

  it('cambiarFiltroRapido_respuestaViejaNoPisa', () => {
    crear();
    const vieja = new Subject<HorarioEspecial[]>();
    const nueva = new Subject<HorarioEspecial[]>();
    servicio.listarEspeciales.and.returnValues(vieja, nueva);
    component.cambiarVendedorFiltro(vendedores[0]);
    component.cambiarVendedorFiltro(vendedores[1]);
    nueva.next([especiales[1]]);
    vieja.next([especiales[0]]);
    expect(component.especiales).toEqual([especiales[1]]);
  });

  function abrirDialogo(resultado: Promise<HorarioEspecial>): { componentInstance: Record<string, unknown> } {
    const ref = { componentInstance: {} as Record<string, unknown>, result: resultado };
    modales.open.and.returnValue(ref as never);
    return ref;
  }

  it('agregar_abreDialogo', () => {
    crear();
    const ref = abrirDialogo(new Promise<HorarioEspecial>(() => undefined));
    component.agregar();
    expect(modales.open).toHaveBeenCalledTimes(1);
    expect(modales.open.calls.first().args[0]).toBe(EspecialDialogoComponent);
    expect(modales.open.calls.first().args[1]).toEqual(
      jasmine.objectContaining({ size: 'lg', backdrop: 'static', keyboard: false }));
    expect(ref.componentInstance['vendedores']).toEqual(vendedores);
    expect(ref.componentInstance['especial']).toBeUndefined();
  });

  it('editar_abreDialogoConDatos', () => {
    crear();
    const ref = abrirDialogo(new Promise<HorarioEspecial>(() => undefined));
    component.editar(especiales[0]);
    expect(modales.open).toHaveBeenCalledTimes(1);
    expect(ref.componentInstance['especial']).toBe(especiales[0]);
    expect(ref.componentInstance['vendedores']).toEqual(vendedores);
  });

  it('cerradoConResultado_recarga', async () => {
    crear();
    abrirDialogo(Promise.resolve(especiales[0]));
    servicio.listarEspeciales.calls.reset();
    component.agregar();
    await fixture.whenStable();
    expect(servicio.listarEspeciales).toHaveBeenCalledTimes(1);
  });

  it('descartado_noRecarga', async () => {
    crear();
    abrirDialogo(Promise.reject(undefined));
    servicio.listarEspeciales.calls.reset();
    component.editar(especiales[0]);
    await fixture.whenStable();
    expect(servicio.listarEspeciales).not.toHaveBeenCalled();
  });

  it('quitar_confirmado_llamaYRecarga', async () => {
    crear();
    servicio.listarEspeciales.calls.reset();
    await component.quitar(especiales[0]);
    expect(servicio.quitarEspecial).toHaveBeenCalledOnceWith('001', 'V', '2026-12-10');
    expect(servicio.listarEspeciales).toHaveBeenCalledTimes(1);
  });

  it('cargar_conError_vaciaLaLista', () => {
    crear();
    expect(component.especiales.length).toBe(2);
    servicio.listarEspeciales.and.returnValue(throwError(() => ({ error: { message: 'Falla' } })));
    component.cambiarVendedorFiltro(null);
    expect(component.especiales).toEqual([]);
  });

  it('quitar_cancelado_noLlama', async () => {
    crear();
    swal.and.resolveTo({ isConfirmed: false } as never);
    await component.quitar(especiales[0]);
    expect(servicio.quitarEspecial).not.toHaveBeenCalled();
  });
});
