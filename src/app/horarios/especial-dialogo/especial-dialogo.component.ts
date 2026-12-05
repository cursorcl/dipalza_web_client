import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';

import { mensajeError, mostrarErrorToast, mostrarExitoToast } from '../../usuarios/toast.util';
import { HORARIO_BASE_ENTRADA, HORARIO_BASE_SALIDA, tramoValido } from '../formato-horarios';
import { HorariosService } from '../horarios.service';
import { HorarioEspecial, HorarioVendedorFila } from '../models/horarios.models';

/**
 * Diálogo para agregar o editar un horario especial. En modo edición (`especial` informado)
 * el vendedor y la fecha quedan fijos. Se cierra con el horario guardado.
 */
@Component({
  selector: 'app-especial-dialogo',
  imports: [FormsModule],
  templateUrl: './especial-dialogo.component.html'
})
export class EspecialDialogoComponent implements OnInit {
  readonly maxMotivo = 120;

  /** Lista de vendedores ya cargada por la pestaña. */
  vendedores: HorarioVendedorFila[] = [];
  /** Horario a editar; si no se informa, el diálogo agrega uno nuevo. */
  especial?: HorarioEspecial;

  editando = false;
  guardando = false;
  formVendedor: HorarioVendedorFila | null = null;
  formFecha = '';
  formTrabaja = true;
  formEntrada = HORARIO_BASE_ENTRADA;
  formSalida = HORARIO_BASE_SALIDA;
  formMotivo = '';

  readonly activeModal = inject(NgbActiveModal);
  private servicio = inject(HorariosService);
  private destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    const e = this.especial;
    if (!e) {
      return;
    }
    this.editando = true;
    this.formVendedor = this.vendedores.find(v => v.codigo === e.codigo && v.tipo === e.tipo)
      ?? { codigo: e.codigo, tipo: e.tipo, nombre: e.codigo, usaBase: true, minutosSemana: 0 };
    this.formFecha = e.fecha;
    this.formTrabaja = e.trabaja;
    this.formEntrada = e.entrada ?? '';
    this.formSalida = e.salida ?? '';
    this.formMotivo = e.motivo ?? '';
  }

  get tramoOk(): boolean {
    return tramoValido({
      diaSemana: 1,
      trabaja: this.formTrabaja,
      entrada: this.formEntrada || null,
      salida: this.formSalida || null
    });
  }

  get puedeGuardar(): boolean {
    return !!this.formVendedor && !!this.formFecha && this.tramoOk && this.formMotivo.trim().length <= this.maxMotivo;
  }

  cambiarTrabaja(valor: boolean): void {
    this.formTrabaja = valor;
    if (valor && !this.formEntrada && !this.formSalida) {
      this.formEntrada = HORARIO_BASE_ENTRADA;
      this.formSalida = HORARIO_BASE_SALIDA;
    }
  }

  guardar(): void {
    if (!this.puedeGuardar || this.guardando || !this.formVendedor) {
      return;
    }
    const motivo = this.formMotivo.trim();
    const cuerpo: HorarioEspecial = {
      codigo: this.formVendedor.codigo,
      tipo: this.formVendedor.tipo,
      fecha: this.formFecha,
      trabaja: this.formTrabaja,
      entrada: this.formTrabaja ? this.formEntrada || null : null,
      salida: this.formTrabaja ? this.formSalida || null : null,
      motivo: motivo || null
    };
    this.guardando = true;
    this.servicio.guardarEspecial(cuerpo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: guardado => {
          this.guardando = false;
          mostrarExitoToast('Horario especial guardado');
          this.activeModal.close(guardado);
        },
        error: err => {
          this.guardando = false;
          mostrarErrorToast(mensajeError(err, 'No se pudo guardar el horario especial'));
        }
      });
  }

  cancelar(): void {
    this.activeModal.dismiss();
  }
}
