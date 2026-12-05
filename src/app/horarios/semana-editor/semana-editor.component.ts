import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgxDatatableModule } from '@swimlane/ngx-datatable';
import {
  HORARIO_BASE_ENTRADA,
  HORARIO_BASE_SALIDA,
  LIMITE_SEMANAL_MINUTOS,
  NOMBRES_DIAS,
  formatearMinutos,
  minutosDia,
  minutosSemana,
  tramoValido
} from '../formato-horarios';
import { DiaHorario, HorarioSemanal } from '../models/horarios.models';

@Component({
  selector: 'app-semana-editor',
  standalone: true,
  imports: [NgxDatatableModule],
  templateUrl: './semana-editor.component.html',
  styleUrl: './semana-editor.component.scss'
})
export class SemanaEditorComponent {
  /** Copia de trabajo: el input nunca se muta. */
  filas: DiaHorario[] = [];

  @Input() set dias(valor: DiaHorario[]) {
    this.filas = (valor ?? []).map(d => ({ ...d }));
  }
  @Input() guardando = false;
  @Output() guardar = new EventEmitter<HorarioSemanal>();

  readonly limiteTexto = formatearMinutos(LIMITE_SEMANAL_MINUTOS);
  readonly mensajeInvalido = 'La hora de salida debe ser al menos 1 hora posterior a la de entrada.';

  nombreDia(d: DiaHorario): string {
    return NOMBRES_DIAS[d.diaSemana - 1];
  }

  minutos(d: DiaHorario): number {
    return minutosDia(d);
  }

  texto(m: number): string {
    return formatearMinutos(m);
  }

  esValido(d: DiaHorario): boolean {
    return tramoValido(d);
  }

  totalMinutos(): number {
    return minutosSemana(this.filas);
  }

  superaLimite(): boolean {
    return this.totalMinutos() > LIMITE_SEMANAL_MINUTOS;
  }

  hayInvalidos(): boolean {
    return this.filas.some(d => !tramoValido(d));
  }

  cambiarTrabaja(i: number, valor: boolean): void {
    const dia = this.filas[i];
    dia.trabaja = valor;
    if (valor && !dia.entrada && !dia.salida) {
      dia.entrada = HORARIO_BASE_ENTRADA;
      dia.salida = HORARIO_BASE_SALIDA;
    }
    this.refrescarTabla();
  }

  /** Un input time vacío entrega "": se trata como null. */
  cambiarHora(i: number, campo: 'entrada' | 'salida', valor: string): void {
    this.filas[i][campo] = valor ? valor : null;
    this.refrescarTabla();
  }

  /** La tabla solo repinta ante una referencia nueva de `rows`; las filas son las mismas. */
  private refrescarTabla(): void {
    this.filas = [...this.filas];
  }

  paraGuardar(): HorarioSemanal {
    const dias = this.filas.map(d => ({
      diaSemana: d.diaSemana,
      trabaja: d.trabaja,
      entrada: d.trabaja ? d.entrada : null,
      salida: d.trabaja ? d.salida : null
    }));
    return { dias, minutosSemana: minutosSemana(dias) };
  }

  emitirGuardar(): void {
    if (this.hayInvalidos() || this.guardando) {
      return;
    }
    this.guardar.emit(this.paraGuardar());
  }
}
