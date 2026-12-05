import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';

import { HorariosService } from '../horarios.service';
import { HorarioSemanal } from '../models/horarios.models';
import { HorarioBaseComponent } from './horario-base.component';

function semana(minutos: number): HorarioSemanal {
  return {
    dias: [1, 2, 3, 4, 5, 6, 7].map(d => ({
      diaSemana: d, trabaja: d <= 5, entrada: d <= 5 ? '09:00' : null, salida: d <= 5 ? '18:24' : null
    })),
    minutosSemana: minutos
  };
}

describe('HorarioBaseComponent', () => {
  let fixture: ComponentFixture<HorarioBaseComponent>;
  let component: HorarioBaseComponent;
  let servicio: jasmine.SpyObj<HorariosService>;

  beforeEach(async () => {
    servicio = jasmine.createSpyObj<HorariosService>('HorariosService', ['obtenerBase', 'guardarBase']);
    servicio.obtenerBase.and.returnValue(of(semana(2520)));
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as never);

    await TestBed.configureTestingModule({
      imports: [HorarioBaseComponent],
      providers: [{ provide: HorariosService, useValue: servicio }]
    }).compileComponents();

    fixture = TestBed.createComponent(HorarioBaseComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('base_carga_yGuardaConRespuesta', () => {
    expect(component.base?.minutosSemana).toBe(2520);
    const enviado = semana(2000);
    const respuesta = semana(2100);
    servicio.guardarBase.and.returnValue(of(respuesta));

    component.guardar(enviado);

    expect(servicio.guardarBase).toHaveBeenCalledWith(enviado);
    expect(component.base).toBe(respuesta);
    expect(component.guardando).toBeFalse();
    const args = (Swal.fire as jasmine.Spy).calls.mostRecent().args[0] as { icon: string };
    expect(args.icon).toBe('success');
  });

  it('base_errorGuardar_muestraMensajeServer', () => {
    servicio.guardarBase.and.returnValue(throwError(() => ({ error: { message: 'Horario inválido' } })));

    component.guardar(semana(1));

    const args = (Swal.fire as jasmine.Spy).calls.mostRecent().args[0] as { icon: string; title: string };
    expect(args.icon).toBe('error');
    expect(args.title).toBe('Horario inválido');
    expect(component.guardando).toBeFalse();
  });
});
