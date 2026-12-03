import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { Subject, of, throwError } from 'rxjs';

import { HorariosService } from '../horarios.service';
import { HorarioSemanal } from '../models/horarios.models';
import { HorarioVendedorDialogoComponent } from './horario-vendedor-dialogo.component';

function semana(minutos: number): HorarioSemanal {
  return {
    dias: [1, 2, 3, 4, 5, 6, 7].map(d => ({ diaSemana: d, trabaja: true, entrada: '09:00', salida: '18:24' })),
    minutosSemana: minutos
  };
}

describe('HorarioVendedorDialogoComponent', () => {
  let fixture: ComponentFixture<HorarioVendedorDialogoComponent>;
  let component: HorarioVendedorDialogoComponent;
  let servicio: jasmine.SpyObj<HorariosService>;
  let modal: jasmine.SpyObj<NgbActiveModal>;

  beforeEach(async () => {
    servicio = jasmine.createSpyObj<HorariosService>('HorariosService', ['obtenerVendedor', 'guardarVendedor']);
    servicio.obtenerVendedor.and.returnValue(of(semana(2520)));
    modal = jasmine.createSpyObj<NgbActiveModal>('NgbActiveModal', ['close', 'dismiss']);

    await TestBed.configureTestingModule({
      imports: [HorarioVendedorDialogoComponent],
      providers: [
        { provide: HorariosService, useValue: servicio },
        { provide: NgbActiveModal, useValue: modal }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(HorarioVendedorDialogoComponent);
    component = fixture.componentInstance;
    component.codigo = '01';
    component.tipo = 'V';
    component.nombre = 'Ana';
  });

  it('carga_muestraHorarioDelVendedor', () => {
    fixture.detectChanges();
    expect(servicio.obtenerVendedor).toHaveBeenCalledWith('01', 'V');
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.modal-title')!.textContent).toContain('Horario de Ana');
    expect(el.querySelector('app-semana-editor')).not.toBeNull();
    expect(component.dias.length).toBe(7);
  });

  it('guardar_ok_cierraConRespuesta', () => {
    const respuesta = semana(2400);
    servicio.guardarVendedor.and.returnValue(of(respuesta));
    fixture.detectChanges();
    const enviado = semana(2400);

    component.guardar(enviado);

    expect(servicio.guardarVendedor).toHaveBeenCalledWith('01', 'V', enviado);
    expect(modal.close).toHaveBeenCalledWith(respuesta);
  });

  it('guardar_error_muestraMensajeYQuedaAbierto', () => {
    servicio.guardarVendedor.and.returnValue(throwError(() => new Error('falla')));
    fixture.detectChanges();

    component.guardar(semana(2400));

    expect(modal.close).not.toHaveBeenCalled();
    expect(component.guardando).toBeFalse();
  });

  it('cancelar_dismiss', () => {
    fixture.detectChanges();
    const cancelar: HTMLButtonElement = fixture.nativeElement.querySelector('.modal-footer button');
    cancelar.click();
    expect(modal.dismiss).toHaveBeenCalled();
  });

  it('guardando_deshabilitaCancelar', () => {
    servicio.guardarVendedor.and.returnValue(new Subject<HorarioSemanal>());
    fixture.detectChanges();

    component.guardar(semana(2400));
    fixture.detectChanges();

    const botones: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.modal-footer button, .modal-header button')
    );
    expect(botones.length).toBe(2);
    expect(botones.every(b => b.disabled)).toBeTrue();
  });
});
