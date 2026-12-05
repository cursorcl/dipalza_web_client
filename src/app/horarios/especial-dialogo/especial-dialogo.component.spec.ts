import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { Subject, of, throwError } from 'rxjs';
import Swal from 'sweetalert2';

import { HorariosService } from '../horarios.service';
import { HorarioEspecial, HorarioVendedorFila } from '../models/horarios.models';
import { EspecialDialogoComponent } from './especial-dialogo.component';

describe('EspecialDialogoComponent', () => {
  let fixture: ComponentFixture<EspecialDialogoComponent>;
  let component: EspecialDialogoComponent;
  let servicio: jasmine.SpyObj<HorariosService>;
  let modal: jasmine.SpyObj<NgbActiveModal>;
  let swal: jasmine.Spy;

  const vendedores: HorarioVendedorFila[] = [
    { codigo: '001', tipo: 'V', nombre: 'Ana Pérez', usaBase: true, minutosSemana: 2520 },
    { codigo: '002', tipo: 'V', nombre: 'Luis Soto', usaBase: false, minutosSemana: 2400 }
  ];
  const existente: HorarioEspecial = {
    codigo: '001', tipo: 'V', fecha: '2026-12-10', trabaja: true, entrada: '09:00', salida: '14:00', motivo: 'Trámite'
  };

  beforeEach(async () => {
    servicio = jasmine.createSpyObj<HorariosService>('HorariosService', ['guardarEspecial']);
    servicio.guardarEspecial.and.callFake(e => of(e));
    modal = jasmine.createSpyObj<NgbActiveModal>('NgbActiveModal', ['close', 'dismiss']);
    swal = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as never);

    await TestBed.configureTestingModule({
      imports: [EspecialDialogoComponent],
      providers: [
        { provide: HorariosService, useValue: servicio },
        { provide: NgbActiveModal, useValue: modal }
      ]
    }).compileComponents();
  });

  function crear(especial?: HorarioEspecial): void {
    fixture = TestBed.createComponent(EspecialDialogoComponent);
    component = fixture.componentInstance;
    component.vendedores = vendedores;
    component.especial = especial;
    fixture.detectChanges();
  }

  function llenar(): void {
    component.formVendedor = vendedores[0];
    component.formFecha = '2026-12-15';
    component.formTrabaja = true;
    component.formEntrada = '09:00';
    component.formSalida = '15:00';
    component.formMotivo = '  Feria ';
  }

  it('guardar_ok_cierraConResultado', () => {
    crear();
    llenar();
    component.guardar();
    const esperado: HorarioEspecial = {
      codigo: '001', tipo: 'V', fecha: '2026-12-15', trabaja: true, entrada: '09:00', salida: '15:00', motivo: 'Feria'
    };
    expect(servicio.guardarEspecial).toHaveBeenCalledOnceWith(esperado);
    expect(modal.close).toHaveBeenCalledOnceWith(esperado);
  });

  it('guardar_error_muestraMensajeYQuedaAbierto', () => {
    crear();
    llenar();
    servicio.guardarEspecial.and.returnValue(throwError(() => ({ error: { message: 'Mal horario' } })));
    component.guardar();
    const toast = swal.calls.mostRecent().args[0] as { icon?: string; title?: string };
    expect(toast.icon).toBe('error');
    expect(toast.title).toBe('Mal horario');
    expect(modal.close).not.toHaveBeenCalled();
    expect(component.guardando).toBeFalse();
  });

  it('guardar_dosVecesMientrasGuarda_llamaUnaVez', () => {
    crear();
    llenar();
    servicio.guardarEspecial.and.returnValue(new Subject<HorarioEspecial>());
    component.guardar();
    component.guardar();
    expect(servicio.guardarEspecial).toHaveBeenCalledTimes(1);
  });

  it('cancelar_dismiss', () => {
    crear();
    const cancelar: HTMLButtonElement = fixture.nativeElement.querySelector('.modal-footer button');
    cancelar.click();
    expect(modal.dismiss).toHaveBeenCalled();
  });

  it('guardando_deshabilitaBotones', () => {
    crear();
    llenar();
    servicio.guardarEspecial.and.returnValue(new Subject<HorarioEspecial>());
    component.guardar();
    fixture.detectChanges();
    const botones: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.modal-footer button, .modal-header button'));
    expect(botones.length).toBe(3);
    expect(botones.every(b => b.disabled)).toBeTrue();
  });

  it('validacion_deshabilitaGuardar', () => {
    crear();
    const guardar = (): HTMLButtonElement => fixture.nativeElement.querySelector('button[type="submit"]');
    expect(guardar().disabled).toBeTrue(); // sin vendedor ni fecha

    llenar();
    component.formSalida = '09:30';
    fixture.detectChanges();
    expect(component.puedeGuardar).toBeFalse();
    expect(guardar().disabled).toBeTrue();
    component.guardar();
    expect(servicio.guardarEspecial).not.toHaveBeenCalled();

    component.formSalida = '15:00';
    component.formMotivo = 'x'.repeat(121);
    expect(component.puedeGuardar).toBeFalse();

    component.formMotivo = 'Feria';
    fixture.detectChanges();
    expect(guardar().disabled).toBeFalse();
  });

  it('noTrabaja_enviaHorasNull', () => {
    crear();
    llenar();
    component.formTrabaja = false;
    component.formMotivo = '';
    component.guardar();
    expect(servicio.guardarEspecial).toHaveBeenCalledOnceWith({
      codigo: '001', tipo: 'V', fecha: '2026-12-15', trabaja: false, entrada: null, salida: null, motivo: null
    });
  });

  it('edicion_bloqueaVendedorYFecha', async () => {
    crear(existente);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(component.editando).toBeTrue();
    expect(component.formVendedor?.codigo).toBe('001');
    expect(component.formFecha).toBe('2026-12-10');
    expect(component.formEntrada).toBe('09:00');
    expect(component.formMotivo).toBe('Trámite');
    expect(fixture.nativeElement.querySelector('.modal-title').textContent).toContain('Editar horario especial');
    expect((fixture.nativeElement.querySelector('#vendedorEspecial') as HTMLSelectElement).disabled).toBeTrue();
    expect((fixture.nativeElement.querySelector('#fechaEspecial') as HTMLInputElement).disabled).toBeTrue();
  });

  it('alAbrir_sinError', () => {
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
});
