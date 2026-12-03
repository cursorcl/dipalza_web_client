import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import Swal from 'sweetalert2';

import { HorariosService } from '../horarios.service';
import { HorarioEspecial, HorarioVendedorFila } from '../models/horarios.models';
import { esperarTabla, escribirBusqueda } from '../tabla-testing.spec';
import { EspecialesComponent } from './especiales.component';

describe('EspecialesComponent', () => {
  let fixture: ComponentFixture<EspecialesComponent>;
  let component: EspecialesComponent;
  let servicio: jasmine.SpyObj<HorariosService>;
  let swal: jasmine.Spy;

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

    await TestBed.configureTestingModule({
      imports: [EspecialesComponent],
      providers: [{ provide: HorariosService, useValue: servicio }]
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

  function llenarForm(): void {
    component.formVendedor = vendedores[0];
    component.formFecha = '2026-12-15';
    component.formTrabaja = true;
    component.formEntrada = '09:00';
    component.formSalida = '15:00';
    component.formMotivo = '  Feria ';
  }

  it('guardar_tramoInvalido_noLlama', () => {
    crear();
    llenarForm();
    component.formSalida = '09:30';
    expect(component.puedeGuardar).toBeFalse();
    component.guardar();
    expect(servicio.guardarEspecial).not.toHaveBeenCalled();
  });

  it('guardar_valido_enviaCuerpoYRecarga', () => {
    crear();
    llenarForm();
    servicio.listarEspeciales.calls.reset();
    component.guardar();
    expect(servicio.guardarEspecial).toHaveBeenCalledOnceWith({
      codigo: '001', tipo: 'V', fecha: '2026-12-15', trabaja: true, entrada: '09:00', salida: '15:00', motivo: 'Feria'
    });
    expect(servicio.listarEspeciales).toHaveBeenCalledTimes(1);
  });

  it('guardar_noTrabaja_enviaHorasNull', () => {
    crear();
    llenarForm();
    component.formTrabaja = false;
    component.formMotivo = '';
    component.guardar();
    expect(servicio.guardarEspecial).toHaveBeenCalledOnceWith({
      codigo: '001', tipo: 'V', fecha: '2026-12-15', trabaja: false, entrada: null, salida: null, motivo: null
    });
  });

  it('guardar_errorServer_muestraMensaje', () => {
    crear();
    llenarForm();
    servicio.guardarEspecial.and.returnValue(throwError(() => ({ error: { message: 'Mal horario' } })));
    component.guardar();
    const toast = swal.calls.mostRecent().args[0] as { icon?: string; title?: string };
    expect(toast.icon).toBe('error');
    expect(toast.title).toBe('Mal horario');
    expect(component.ocupado).toBeFalse();
  });

  it('editar_bloqueaVendedorYFecha', async () => {
    crear();
    component.editar(especiales[0]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(component.editando).toBeTrue();
    expect(component.formVendedor?.codigo).toBe('001');
    expect(component.formFecha).toBe('2026-12-10');
    expect(component.formEntrada).toBe('09:00');
    const sel = fixture.nativeElement.querySelector('#vendedorEspecial') as HTMLSelectElement;
    const fecha = fixture.nativeElement.querySelector('#fechaEspecial') as HTMLInputElement;
    expect(sel.disabled).toBeTrue();
    expect(fecha.disabled).toBeTrue();
  });

  it('quitar_confirmado_llamaYRecarga', async () => {
    crear();
    servicio.listarEspeciales.calls.reset();
    await component.quitar(especiales[0]);
    expect(servicio.quitarEspecial).toHaveBeenCalledOnceWith('001', 'V', '2026-12-10');
    expect(servicio.listarEspeciales).toHaveBeenCalledTimes(1);
  });

  it('formulario_alAbrir_sinError', () => {
    crear();
    expect(component.tramoOk).toBeTrue();
    expect(component.formEntrada).toBe('09:00');
    expect(component.formSalida).toBe('18:24');
    expect(fixture.nativeElement.querySelector('.text-danger')).toBeNull();
  });

  it('cambiarTrabaja_sinHoras_cargaHorasBase', () => {
    crear();
    component.formTrabaja = false;
    component.formEntrada = '';
    component.formSalida = '';
    component.cambiarTrabaja(true);
    expect(component.formEntrada).toBe('09:00');
    expect(component.formSalida).toBe('18:24');
  });

  it('quitar_filaEnEdicion_limpiaFormulario', async () => {
    crear();
    component.editar(especiales[0]);
    await component.quitar(especiales[0]);
    expect(component.editando).toBeFalse();
    expect(component.formVendedor).toBeNull();
    expect(component.formFecha).toBe('');
  });

  it('quitar_otraFila_noTocaElFormulario', async () => {
    crear();
    component.editar(especiales[0]);
    await component.quitar(especiales[1]);
    expect(component.editando).toBeTrue();
    expect(component.formFecha).toBe('2026-12-10');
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
