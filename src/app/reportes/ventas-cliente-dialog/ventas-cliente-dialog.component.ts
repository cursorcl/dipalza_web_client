import { Component, Input, inject } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { formatearPesos } from 'app/metas/formato-metas';
import { ClienteMes } from '../models/reporte-clientes.models';
import { formatearFecha } from '../agrupar-reporte';

/** Diálogo con las ventas del mes de un cliente (vista "Mes por cliente"). */
@Component({
  selector: 'app-ventas-cliente-dialog',
  templateUrl: './ventas-cliente-dialog.component.html'
})
export class VentasClienteDialogComponent {

  @Input() cliente: ClienteMes | null = null;
  /** "código · nombre" del vendedor. */
  @Input() vendedor = '';
  /** Mes del reporte, 'yyyy-MM'. */
  @Input() mes = '';

  readonly formatearPesos = formatearPesos;
  readonly formatearFecha = formatearFecha;

  private activeModal = inject(NgbActiveModal);

  /** "2026-12" -> "12-2026". */
  get mesTexto(): string {
    const [anio, m] = this.mes.split('-');
    return m ? `${m}-${anio}` : this.mes;
  }

  cerrar(): void {
    this.activeModal.close();
  }
}
