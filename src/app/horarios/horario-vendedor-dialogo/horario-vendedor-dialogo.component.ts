import { Component, OnInit, inject } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';

import { mensajeError, mostrarErrorToast, mostrarExitoToast } from '../../usuarios/toast.util';
import { HorariosService } from '../horarios.service';
import { DiaHorario, HorarioSemanal } from '../models/horarios.models';
import { SemanaEditorComponent } from '../semana-editor/semana-editor.component';

/** Diálogo para editar el horario propio de un vendedor. Se cierra con el horario guardado. */
@Component({
  selector: 'app-horario-vendedor-dialogo',
  imports: [SemanaEditorComponent],
  templateUrl: './horario-vendedor-dialogo.component.html'
})
export class HorarioVendedorDialogoComponent implements OnInit {
  codigo = '';
  tipo = '';
  nombre = '';

  cargando = true;
  guardando = false;
  /** Referencia estable para el editor: solo se reasigna al cargar. */
  dias: DiaHorario[] = [];
  errorCarga = '';

  readonly activeModal = inject(NgbActiveModal);
  private servicio = inject(HorariosService);

  ngOnInit(): void {
    this.servicio.obtenerVendedor(this.codigo, this.tipo).subscribe({
      next: horario => {
        this.dias = horario.dias;
        this.cargando = false;
      },
      error: err => {
        this.cargando = false;
        this.errorCarga = mensajeError(err, `No se pudo cargar el horario de ${this.nombre}`);
        mostrarErrorToast(this.errorCarga);
      }
    });
  }

  guardar(horario: HorarioSemanal): void {
    this.guardando = true;
    this.servicio.guardarVendedor(this.codigo, this.tipo, horario).subscribe({
      next: respuesta => {
        this.guardando = false;
        mostrarExitoToast(`Horario de ${this.nombre} guardado`);
        this.activeModal.close(respuesta);
      },
      error: err => {
        this.guardando = false;
        mostrarErrorToast(mensajeError(err, `No se pudo guardar el horario de ${this.nombre}`));
      }
    });
  }

  cancelar(): void {
    this.activeModal.dismiss();
  }
}
