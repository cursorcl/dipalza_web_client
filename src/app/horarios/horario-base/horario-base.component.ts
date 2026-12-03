import { Component, OnInit, inject } from '@angular/core';

import { mensajeError, mostrarErrorToast, mostrarExitoToast } from '../../usuarios/toast.util';
import { HorariosService } from '../horarios.service';
import { HorarioSemanal } from '../models/horarios.models';
import { SemanaEditorComponent } from '../semana-editor/semana-editor.component';

/** Edita el horario base semanal que usan los vendedores sin horario propio. */
@Component({
  selector: 'app-horario-base',
  imports: [SemanaEditorComponent],
  templateUrl: './horario-base.component.html'
})
export class HorarioBaseComponent implements OnInit {
  base: HorarioSemanal | null = null;
  cargando = true;
  guardando = false;

  private servicio = inject(HorariosService);

  ngOnInit(): void {
    this.servicio.obtenerBase().subscribe({
      next: base => {
        this.base = base;
        this.cargando = false;
      },
      error: err => {
        this.cargando = false;
        mostrarErrorToast(mensajeError(err, 'No se pudo cargar el horario base'));
      }
    });
  }

  guardar(horario: HorarioSemanal): void {
    this.guardando = true;
    this.servicio.guardarBase(horario).subscribe({
      next: base => {
        this.base = base;
        this.guardando = false;
        mostrarExitoToast('Horario base guardado');
      },
      error: err => {
        this.guardando = false;
        mostrarErrorToast(mensajeError(err, 'No se pudo guardar el horario base'));
      }
    });
  }
}
