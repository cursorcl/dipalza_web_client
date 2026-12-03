import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DiaHorario, HorarioSemanal } from '../models/horarios.models';
import { esperarTabla } from '../tabla-testing.spec';
import { SemanaEditorComponent } from './semana-editor.component';

function semanaBase(): DiaHorario[] {
  return [1, 2, 3, 4, 5, 6, 7].map(d => ({
    diaSemana: d,
    trabaja: d <= 5,
    entrada: d <= 5 ? '09:00' : null,
    salida: d <= 5 ? '18:24' : null
  }));
}

describe('SemanaEditorComponent', () => {
  let fixture: ComponentFixture<SemanaEditorComponent>;
  let component: SemanaEditorComponent;
  let entrada: DiaHorario[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SemanaEditorComponent] }).compileComponents();
    fixture = TestBed.createComponent(SemanaEditorComponent);
    component = fixture.componentInstance;
    entrada = semanaBase();
    component.dias = entrada;
    fixture.detectChanges();
  });

  it('total_base_2520', () => {
    expect(component.totalMinutos()).toBe(2520);
  });

  it('aviso_2520_noMuestra', () => {
    expect(component.superaLimite()).toBeFalse();
    expect(fixture.nativeElement.textContent).not.toContain('Supera las 42 horas semanales.');
  });

  it('aviso_2521_muestra', () => {
    component.filas[4].salida = '18:25';
    fixture.detectChanges();
    expect(component.totalMinutos()).toBe(2521);
    expect(component.superaLimite()).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('Supera las 42 horas semanales.');
  });

  it('invalido_deshabilitaGuardar', async () => {
    component.cambiarHora(0, 'salida', '09:30');
    fixture.detectChanges();
    await esperarTabla(fixture);
    expect(component.hayInvalidos()).toBeTrue();
    expect(fixture.nativeElement.textContent)
      .toContain('La hora de salida debe ser al menos 1 hora posterior a la de entrada.');
    const boton: HTMLButtonElement = fixture.nativeElement.querySelector('button.btn-guardar');
    expect(boton.disabled).toBeTrue();
  });

  it('guardando_deshabilitaGuardar', () => {
    component.guardando = true;
    fixture.detectChanges();
    const boton: HTMLButtonElement = fixture.nativeElement.querySelector('button.btn-guardar');
    expect(boton.disabled).toBeTrue();
  });

  it('paraGuardar_noTrabaja_enviaHorasNull', () => {
    component.filas[0].trabaja = false; // conserva horas
    const payload = component.paraGuardar();
    expect(payload.dias[0].trabaja).toBeFalse();
    expect(payload.dias[0].entrada).toBeNull();
    expect(payload.dias[0].salida).toBeNull();
    expect(payload.minutosSemana).toBe(2016);
  });

  it('cambiarTrabaja_proponeHorarioBase', () => {
    component.cambiarTrabaja(5, true);
    expect(component.filas[5].trabaja).toBeTrue();
    expect(component.filas[5].entrada).toBe('09:00');
    expect(component.filas[5].salida).toBe('18:24');
  });

  it('tabla_siete_filas_conControles', async () => {
    await esperarTabla(fixture);
    expect(fixture.nativeElement.querySelectorAll('datatable-body-row').length).toBe(7);
    expect(fixture.nativeElement.querySelector('input[aria-label="Trabaja el Lunes"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('input[aria-label="Entrada Lunes"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('datatable-footer')).toBeNull();
  });

  it('noMutaInput', () => {
    component.cambiarTrabaja(5, true);
    component.filas[0].salida = '10:00';
    expect(entrada).toEqual(semanaBase());
  });

  it('guardar_emitePayload', () => {
    let emitido: HorarioSemanal | undefined;
    component.guardar.subscribe(v => (emitido = v));
    const boton: HTMLButtonElement = fixture.nativeElement.querySelector('button.btn-guardar');
    boton.click();
    expect(emitido).toBeDefined();
    expect(emitido!.dias.length).toBe(7);
    expect(emitido!.minutosSemana).toBe(2520);
  });
});
