import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import Swal from 'sweetalert2';

import { HorariosService } from '../horarios.service';
import { HorarioSemanal, HorarioVendedorFila } from '../models/horarios.models';
import { esperarTabla, escribirBusqueda } from '../tabla-testing.spec';
import { HorarioVendedoresComponent } from './horario-vendedores.component';

function semana(minutos: number): HorarioSemanal {
  return {
    dias: [1, 2, 3, 4, 5, 6, 7].map(d => ({ diaSemana: d, trabaja: true, entrada: '09:00', salida: '18:24' })),
    minutosSemana: minutos
  };
}

describe('HorarioVendedoresComponent', () => {
  let fixture: ComponentFixture<HorarioVendedoresComponent>;
  let component: HorarioVendedoresComponent;
  let servicio: jasmine.SpyObj<HorariosService>;
  let swal: jasmine.Spy;

  function filas(): HorarioVendedorFila[] {
    return [
      { codigo: '01', tipo: 'V', nombre: 'Ana', usaBase: true, minutosSemana: 2520 },
      { codigo: '02', tipo: 'V', nombre: 'Beto', usaBase: false, minutosSemana: 3000 }
    ];
  }

  beforeEach(async () => {
    servicio = jasmine.createSpyObj<HorariosService>('HorariosService', [
      'listarVendedores', 'obtenerVendedor', 'guardarVendedor', 'volverABase', 'obtenerBase'
    ]);
    servicio.listarVendedores.and.returnValue(of(filas()));
    servicio.obtenerBase.and.returnValue(of(semana(2520)));
    swal = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as never);

    await TestBed.configureTestingModule({
      imports: [HorarioVendedoresComponent],
      providers: [{ provide: HorariosService, useValue: servicio }]
    }).compileComponents();

    fixture = TestBed.createComponent(HorarioVendedoresComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('vendedores_listaConTotales', async () => {
    await esperarTabla(fixture);
    const filasDom = fixture.nativeElement.querySelectorAll('datatable-body-row');
    expect(filasDom.length).toBe(2);
    expect(filasDom[0].textContent).toContain('Ana');
    expect(filasDom[0].textContent).toContain('Horario base');
    expect(filasDom[0].textContent).toContain('42 h 00 min');
    expect(filasDom[1].textContent).toContain('Horario propio');
    expect(filasDom[1].textContent).toContain('50 h 00 min');
    expect(filasDom[1].textContent).toContain('Supera las 42 horas');
    expect(filasDom[0].textContent).not.toContain('Supera las 42 horas');
  });

  it('filtro_buscar_reduceFilas', () => {
    expect(component.rows.length).toBe(2);
    escribirBusqueda(fixture, '#buscarVendedores', 'bet');
    expect(component.rows.length).toBe(1);
    expect(component.rows[0].nombre).toBe('Beto');
    escribirBusqueda(fixture, '#buscarVendedores', '01');
    expect(component.rows.length).toBe(1);
    expect(component.rows[0].nombre).toBe('Ana');
    expect(component.vendedores.length).toBe(2);
  });

  it('filtro_reiniciaPagina', () => {
    component.table!.offset = 3;
    escribirBusqueda(fixture, '#buscarVendedores', 'ana');
    expect(component.table!.offset).toBe(0);
  });

  it('guardando_deshabilitaAcciones', async () => {
    component.guardando = true;
    fixture.detectChanges();
    await esperarTabla(fixture);
    const botones: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('datatable-body-row button'));
    expect(botones.length).toBe(3);
    expect(botones.every(b => b.disabled)).toBeTrue();
  });

  it('vendedores_editarYGuardar_actualizaFila', () => {
    const editada = semana(2400);
    servicio.obtenerVendedor.and.returnValue(of(semana(2520)));
    servicio.guardarVendedor.and.returnValue(of(editada));
    const fila = component.vendedores[0];

    component.editar(fila);
    expect(servicio.obtenerVendedor).toHaveBeenCalledWith('01', 'V');
    expect(component.editando).toBe(fila);

    const enviado = semana(2400);
    component.guardar(enviado);

    expect(servicio.guardarVendedor).toHaveBeenCalledWith('01', 'V', enviado);
    expect(fila.usaBase).toBeFalse();
    expect(fila.minutosSemana).toBe(2400);
  });

  it('volverABase_confirmado_recargaFila', async () => {
    servicio.volverABase.and.returnValue(of(undefined));
    const fila = component.vendedores[1];

    await component.volverABase(fila);

    const args = swal.calls.first().args[0] as { text?: string; title?: string };
    expect(`${args.title ?? ''}${args.text ?? ''}`).toContain('¿Volver al horario base? Se borrará el horario propio de Beto.');
    expect(servicio.volverABase).toHaveBeenCalledWith('02', 'V');
    expect(fila.usaBase).toBeTrue();
    expect(fila.minutosSemana).toBe(2520);
  });

  it('volverABase_cancelado_noLlama', async () => {
    swal.and.resolveTo({ isConfirmed: false } as never);

    await component.volverABase(component.vendedores[1]);

    expect(servicio.volverABase).not.toHaveBeenCalled();
    expect(component.vendedores[1].usaBase).toBeFalse();
  });

  it('editarAyLuegoB_respuestaDeANoPisaB', () => {
    const putA = new Subject<HorarioSemanal>();
    servicio.obtenerVendedor.and.returnValue(of(semana(2520)));
    servicio.guardarVendedor.and.returnValue(putA);
    const [a, b] = component.vendedores;
    component.editar(a);
    component.guardar(semana(2400));

    const diasB = semana(1000).dias;
    servicio.obtenerVendedor.and.returnValue(of({ dias: diasB, minutosSemana: 1000 }));
    component.editar(b);
    putA.next(semana(2400));
    putA.complete();

    expect(a.usaBase).toBeFalse();
    expect(a.minutosSemana).toBe(2400);
    expect(component.editando).toBe(b);
    expect(component.diasEditando).toBe(diasB);
  });

  it('editarRapidoAyB_ganaElUltimoClic', () => {
    const respA = new Subject<HorarioSemanal>();
    const respB = new Subject<HorarioSemanal>();
    const [a, b] = component.vendedores;
    servicio.obtenerVendedor.and.callFake((codigo: string) => (codigo === '01' ? respA : respB));
    component.editar(a);
    component.editar(b);
    const diasB = semana(1000).dias;
    respB.next({ dias: diasB, minutosSemana: 1000 });
    respA.next(semana(2520));

    expect(component.editando).toBe(b);
    expect(component.diasEditando).toBe(diasB);
  });

  it('volverABase_cancelaCargaDeEdicionPendiente', async () => {
    const resp = new Subject<HorarioSemanal>();
    servicio.obtenerVendedor.and.returnValue(resp);
    servicio.volverABase.and.returnValue(of(undefined));
    const fila = component.vendedores[1];
    component.editar(fila);

    await component.volverABase(fila);
    resp.next(semana(2400));

    expect(component.editando).toBeNull();
    expect(component.diasEditando).toEqual([]);
  });

  it('volverABase_deleteOkBaseFalla_filaQuedaEnBase', async () => {
    servicio.volverABase.and.returnValue(of(undefined));
    servicio.obtenerBase.and.returnValue(throwError(() => new Error('falla')));
    const recarga = filas();
    recarga[1] = { ...recarga[1], usaBase: true, minutosSemana: 2520 };
    servicio.listarVendedores.and.returnValue(of(recarga));
    const fila = component.vendedores[1];
    swal.calls.reset();

    await component.volverABase(fila);

    expect(fila.usaBase).toBeTrue();
    expect(servicio.listarVendedores).toHaveBeenCalledTimes(2);
    expect(component.vendedores[1].minutosSemana).toBe(2520);
    const llamadas = swal.calls.allArgs().map(a => JSON.stringify(a[0]));
    expect(llamadas.some(l => l.includes('No se pudo volver'))).toBeFalse();
  });
});
