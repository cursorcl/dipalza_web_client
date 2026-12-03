import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';

import { mensajeError, mostrarErrorToast, mostrarExitoToast } from '../../usuarios/toast.util';
import { HorariosService } from '../horarios.service';

/** Diálogo para agregar un feriado manual. Se cierra con el feriado guardado. */
@Component({
  selector: 'app-feriado-dialogo',
  imports: [FormsModule],
  templateUrl: './feriado-dialogo.component.html'
})
export class FeriadoDialogoComponent {
  readonly maxDescripcion = 80;
  fecha = '';
  descripcion = '';
  guardando = false;

  readonly activeModal = inject(NgbActiveModal);
  private servicio = inject(HorariosService);
  private destroyRef = inject(DestroyRef);

  get puedeGuardar(): boolean {
    const d = this.descripcion.trim();
    return !!this.fecha && d.length > 0 && d.length <= this.maxDescripcion;
  }

  guardar(): void {
    if (!this.puedeGuardar || this.guardando) {
      return;
    }
    this.guardando = true;
    this.servicio.guardarFeriado(this.fecha, this.descripcion.trim())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: feriado => {
          this.guardando = false;
          mostrarExitoToast('Feriado guardado');
          this.activeModal.close(feriado);
        },
        error: err => {
          this.guardando = false;
          mostrarErrorToast(mensajeError(err, 'No se pudo guardar el feriado'));
        }
      });
  }

  cancelar(): void {
    this.activeModal.dismiss();
  }
}
