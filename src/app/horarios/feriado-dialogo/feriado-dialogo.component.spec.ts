import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { Subject, of, throwError } from 'rxjs';
import Swal from 'sweetalert2';

import { HorariosService } from '../horarios.service';
import { Feriado } from '../models/horarios.models';
import { FeriadoDialogoComponent } from './feriado-dialogo.component';

describe('FeriadoDialogoComponent', () => {
  let fixture: ComponentFixture<FeriadoDialogoComponent>;
  let component: FeriadoDialogoComponent;
  let servicio: jasmine.SpyObj<HorariosService>;
  let modal: jasmine.SpyObj<NgbActiveModal>;
  let swal: jasmine.Spy;
  const feriado: Feriado = { fecha: '2026-06-01', descripcion: 'Feriado local', origen: 'MANUAL' };

  beforeEach(async () => {
    servicio = jasmine.createSpyObj<HorariosService>('HorariosService', ['guardarFeriado']);
    servicio.guardarFeriado.and.returnValue(of(feriado));
    modal = jasmine.createSpyObj<NgbActiveModal>('NgbActiveModal', ['close', 'dismiss']);
    swal = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as never);

    await TestBed.configureTestingModule({
      imports: [FeriadoDialogoComponent],
      providers: [
        { provide: HorariosService, useValue: servicio },
        { provide: NgbActiveModal, useValue: modal }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(FeriadoDialogoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function llenar(): void {
    component.fecha = '2026-06-01';
    component.descripcion = ' Feriado local ';
  }

  it('guardar_ok_cierraConResultado', () => {
    llenar();
    component.guardar();
    expect(servicio.guardarFeriado).toHaveBeenCalledOnceWith('2026-06-01', 'Feriado local');
    expect(modal.close).toHaveBeenCalledOnceWith(feriado);
    expect(component.guardando).toBeFalse();
  });

  it('guardar_error_muestraMensajeYQuedaAbierto', () => {
    llenar();
    servicio.guardarFeriado.and.returnValue(throwError(() => ({ error: { message: 'Fecha duplicada' } })));
    component.guardar();
    const toast = swal.calls.mostRecent().args[0] as { icon?: string; title?: string };
    expect(toast.icon).toBe('error');
    expect(toast.title).toBe('Fecha duplicada');
    expect(modal.close).not.toHaveBeenCalled();
    expect(component.guardando).toBeFalse();
  });

  it('guardar_dosVecesMientrasGuarda_llamaUnaVez', () => {
    llenar();
    servicio.guardarFeriado.and.returnValue(new Subject<Feriado>());
    component.guardar();
    component.guardar();
    expect(servicio.guardarFeriado).toHaveBeenCalledTimes(1);
  });

  it('cancelar_dismiss', () => {
    const cancelar: HTMLButtonElement = fixture.nativeElement.querySelector('.modal-footer button');
    cancelar.click();
    expect(modal.dismiss).toHaveBeenCalled();
  });

  it('guardando_deshabilitaBotones', () => {
    llenar();
    servicio.guardarFeriado.and.returnValue(new Subject<Feriado>());
    component.guardar();
    fixture.detectChanges();
    const botones: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.modal-footer button, .modal-header button'));
    expect(botones.length).toBe(3);
    expect(botones.every(b => b.disabled)).toBeTrue();
  });

  it('validacion_deshabilitaGuardar', async () => {
    const guardar = (): HTMLButtonElement => fixture.nativeElement.querySelector('button[type="submit"]');
    fixture.detectChanges();
    expect(guardar().disabled).toBeTrue();

    component.fecha = '2026-06-01';
    component.descripcion = '   ';
    fixture.detectChanges();
    expect(guardar().disabled).toBeTrue();
    component.guardar();
    expect(servicio.guardarFeriado).not.toHaveBeenCalled();

    component.descripcion = 'x'.repeat(81);
    expect(component.puedeGuardar).toBeFalse();

    component.descripcion = 'Navidad';
    fixture.detectChanges();
    expect(guardar().disabled).toBeFalse();
  });
});
