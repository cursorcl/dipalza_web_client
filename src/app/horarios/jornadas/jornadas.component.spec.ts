import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';

import { HorariosService } from '../horarios.service';
import { HorarioVendedorFila, JornadaFila } from '../models/horarios.models';
import { esperarTabla, escribirBusqueda } from '../tabla-testing.spec';
import { JornadasComponent } from './jornadas.component';

describe('JornadasComponent', () => {
  let fixture: ComponentFixture<JornadasComponent>;
  let component: JornadasComponent;
  let servicio: jasmine.SpyObj<HorariosService>;

  const vendedores: HorarioVendedorFila[] = [
    { codigo: '001', tipo: 'V', nombre: 'Ana Pérez', usaBase: true, minutosSemana: 2520 }
  ];

  function fila(extra: Partial<JornadaFila> = {}): JornadaFila {
    return {
      codigo: '001', tipo: 'V', nombre: 'Ana Pérez', fecha: '2026-12-01',
      trabajaProgramado: true, entradaProgramada: '09:00', salidaProgramada: '18:00', origenProgramado: 'BASE',
      inicio: '2026-12-01T09:05:00', termino: '2026-12-01T18:00:00', ultimaActividad: '2026-12-01T17:58:00',
      origenTermino: 'BLOQUEO', algunEventoSinSenal: false,
      minutosProgramados: 480, minutosReales: 475,
      ...extra
    };
  }

  function crear(): void {
    fixture = TestBed.createComponent(JornadasComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    servicio = jasmine.createSpyObj<HorariosService>('HorariosService', ['listarJornadas', 'listarVendedores']);
    servicio.listarVendedores.and.returnValue(of(vendedores));
    servicio.listarJornadas.and.returnValue(of([fila()]));
    await TestBed.configureTestingModule({
      imports: [JornadasComponent],
      providers: [{ provide: HorariosService, useValue: servicio }]
    }).compileComponents();
  });

  afterEach(() => jasmine.clock().uninstall());

  it('rangoPorDefecto7Dias', () => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 11, 2, 22, 30));
    crear();
    expect(component.desde).toBe('2026-11-26');
    expect(component.hasta).toBe('2026-12-02');
    expect(servicio.listarJornadas).toHaveBeenCalledOnceWith('2026-11-26', '2026-12-02', undefined, undefined);
  });

  it('rangoMayorA62_noConsultaYMuestraMensaje', () => {
    crear();
    servicio.listarJornadas.calls.reset();
    component.desde = '2026-10-01';
    component.hasta = '2026-12-02'; // 63 días inclusive
    component.cambiarRango();
    fixture.detectChanges();
    expect(servicio.listarJornadas).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('El rango debe ser de 1 a 62 días.');
  });

  it('rango62DiasInclusive_esValido', () => {
    crear();
    servicio.listarJornadas.calls.reset();
    component.desde = '2026-10-02';
    component.hasta = '2026-12-02'; // 62 días inclusive
    component.cambiarRango();
    expect(servicio.listarJornadas).toHaveBeenCalledOnceWith('2026-10-02', '2026-12-02', undefined, undefined);
  });

  it('rangoInvertido_noConsulta', () => {
    crear();
    servicio.listarJornadas.calls.reset();
    component.desde = '2026-12-02';
    component.hasta = '2026-12-01';
    component.cambiarRango();
    expect(servicio.listarJornadas).not.toHaveBeenCalled();
    expect(component.rangoValido).toBeFalse();
  });

  it('filtroVendedor_enviaCodigoYTipo', () => {
    crear();
    servicio.listarJornadas.calls.reset();
    component.cambiarVendedorFiltro(vendedores[0]);
    expect(servicio.listarJornadas).toHaveBeenCalledOnceWith(component.desde, component.hasta, '001', 'V');
  });

  it('cargaVieja_noPisaLaNueva', () => {
    const primera = new Subject<JornadaFila[]>();
    servicio.listarJornadas.and.returnValue(primera);
    crear();
    servicio.listarJornadas.and.returnValue(of([fila({ nombre: 'Nueva' })]));
    component.cambiarVendedorFiltro(null);
    primera.next([fila({ nombre: 'Vieja' })]);
    expect(component.jornadas[0].nombre).toBe('Nueva');
  });

  it('estadoJornada_sinInicio_SIN_ACTIVIDAD', () => {
    crear();
    expect(component.estadoJornada(fila({ inicio: null, termino: null, minutosReales: null }))).toBe('SIN_ACTIVIDAD');
  });

  it('estadoJornada_sinTermino_EN_CURSO', () => {
    crear();
    expect(component.estadoJornada(fila({ termino: null, minutosReales: null }))).toBe('EN_CURSO');
  });

  it('estadoJornada_completa', () => {
    crear();
    expect(component.estadoJornada(fila())).toBe('COMPLETA');
  });

  it('fila_sinTermino_muestraGuionEnHorasReales', async () => {
    servicio.listarJornadas.and.returnValue(of([fila({ termino: null, origenTermino: null, minutosReales: null })]));
    crear();
    await esperarTabla(fixture);
    const celdas = fixture.nativeElement.querySelectorAll('datatable-body-row:first-child datatable-body-cell');
    expect(celdas[7].textContent.trim()).toBe('—');
    expect(celdas[7].querySelector('.text-danger')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('En curso / sin término');
  });

  it('diferenciaMayorA30_marcaDanger', async () => {
    servicio.listarJornadas.and.returnValue(of([
      fila({ minutosProgramados: 480, minutosReales: 440 }),
      fila({ fecha: '2026-12-02', minutosProgramados: 480, minutosReales: 450 })
    ]));
    crear();
    await esperarTabla(fixture);
    const filas = fixture.nativeElement.querySelectorAll('datatable-body-row');
    expect(filas[0].querySelectorAll('datatable-body-cell')[7].querySelector('.text-danger')).not.toBeNull();
    expect(filas[1].querySelectorAll('datatable-body-cell')[7].querySelector('.text-danger')).toBeNull();
  });

  it('rangoInvalido_vaciaJornadas', () => {
    crear();
    expect(component.jornadas.length).toBe(1);
    component.desde = '';
    component.cambiarRango();
    expect(component.jornadas).toEqual([]);
  });

  it('cargar_conError_vaciaJornadas', () => {
    crear();
    servicio.listarJornadas.and.returnValue(throwError(() => ({ error: { message: 'Falla' } })));
    component.cambiarRango();
    expect(component.jornadas).toEqual([]);
  });

  it('eventoSinSenal_muestraIcono', async () => {
    servicio.listarJornadas.and.returnValue(of([fila({ algunEventoSinSenal: true })]));
    crear();
    await esperarTabla(fixture);
    expect(fixture.nativeElement.querySelector('[title="Algún registro llegó sin señal y se envió después"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.visually-hidden')?.textContent)
      .toContain('Algún registro llegó sin señal y se envió después');
  });

  it('filtro_buscar_reduceFilas', () => {
    servicio.listarJornadas.and.returnValue(of([fila(), fila({ nombre: 'Beto Soto', codigo: '002' })]));
    crear();
    expect(component.rows.length).toBe(2);
    escribirBusqueda(fixture, '#buscarJornadas', 'beto');
    expect(component.rows.length).toBe(1);
    expect(component.rows[0].nombre).toBe('Beto Soto');
    expect(component.jornadas.length).toBe(2);
  });

  it('filtro_reiniciaPagina', () => {
    crear();
    component.table!.offset = 3;
    escribirBusqueda(fixture, '#buscarJornadas', 'ana');
    expect(component.table!.offset).toBe(0);
  });
});
