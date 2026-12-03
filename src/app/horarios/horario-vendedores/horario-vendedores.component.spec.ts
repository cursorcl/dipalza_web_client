import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import Swal from 'sweetalert2';

import { HorariosService } from '../horarios.service';
import { HorarioSemanal, HorarioVendedorFila } from '../models/horarios.models';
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

  it('vendedores_listaConTotales', () => {
    const filasDom = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(filasDom.length).toBe(2);
    expect(filasDom[0].textContent).toContain('Ana');
    expect(filasDom[0].textContent).toContain('Usa horario base');
    expect(filasDom[0].textContent).toContain('42 h 00 min');
    expect(filasDom[1].textContent).toContain('Horario propio');
    expect(filasDom[1].textContent).toContain('50 h 00 min');
    expect(filasDom[1].textContent).toContain('Supera las 42 horas');
    expect(filasDom[0].textContent).not.toContain('Supera las 42 horas');
  });

  it('vendedores_editarYGuardar_actualizaFila', () => {
    const editada = semana(2400);
    servicio.obtenerVendedor.and.returnValue(of(semana(2520)));
    servicio.guardarVendedor.and.returnValue(of(editada));
    const fila = component.vendedores[0];

    component.editar(fila);
    expect(servicio.obtenerVendedor).toHaveBeenCalledWith('01', 'V');
    expect(component.editando).toBe(fila);

    component.guardar(semana(2400));

    expect(servicio.guardarVendedor).toHaveBeenCalledWith('01', 'V', jasmine.anything());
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
});
