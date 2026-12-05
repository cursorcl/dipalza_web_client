import { Component, HostListener, OnInit, ViewChild, inject } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { DatatableComponent, NgxDatatableModule } from '@swimlane/ngx-datatable';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';

import { mensajeError, mostrarErrorToast } from '../../usuarios/toast.util';
import { LIMITE_SEMANAL_MINUTOS, formatearMinutos } from '../formato-horarios';
import { HorariosService } from '../horarios.service';
import { HorarioSemanal, HorarioVendedorFila } from '../models/horarios.models';
import { HorarioVendedorDialogoComponent } from '../horario-vendedor-dialogo/horario-vendedor-dialogo.component';

/** Lista los vendedores con su horario efectivo y permite editar el horario propio o volver al base. */
@Component({
  selector: 'app-horario-vendedores',
  imports: [NgxDatatableModule],
  templateUrl: './horario-vendedores.component.html'
})
export class HorarioVendedoresComponent implements OnInit {
  /** Lista completa (fuente del filtro); `rows` es lo que muestra la tabla. */
  vendedores: HorarioVendedorFila[] = [];
  rows: HorarioVendedorFila[] = [];
  filtro = '';
  reorderable = true;
  scrollBarHorizontal = window.innerWidth < 1200;
  @ViewChild('table') table?: DatatableComponent;
  cargando = true;
  /** Verdadero mientras una operación (volver al base) está en curso. */
  guardando = false;

  private servicio = inject(HorariosService);
  private modalService = inject(NgbModal);

  ngOnInit(): void {
    this.servicio.listarVendedores().subscribe({
      next: filas => {
        this.vendedores = filas;
        this.aplicarFiltro();
        this.cargando = false;
      },
      error: err => {
        this.cargando = false;
        mostrarErrorToast(mensajeError(err, 'No se pudieron cargar los vendedores'));
      }
    });
  }

  @HostListener('window:resize')
  onResize(): void {
    this.scrollBarHorizontal = window.innerWidth < 1200;
    this.table?.recalculate();
    this.table?.recalculateColumns();
  }

  updateFilter(event: Event): void {
    this.filtro = (event.target as HTMLInputElement).value.toLowerCase().trim();
    this.aplicarFiltro();
    if (this.table) {
      this.table.offset = 0;
    }
  }

  /** Filtra por nombre o código y entrega a la tabla una referencia nueva (las filas se mutan al guardar). */
  private aplicarFiltro(): void {
    const v = this.filtro;
    this.rows = this.vendedores.filter(f => !v || f.nombre.toLowerCase().includes(v) || f.codigo.toLowerCase().includes(v));
  }

  texto(minutos: number): string {
    return formatearMinutos(minutos);
  }

  superaLimite(fila: HorarioVendedorFila): boolean {
    return fila.minutosSemana > LIMITE_SEMANAL_MINUTOS;
  }

  editar(fila: HorarioVendedorFila): void {
    const modalRef = this.modalService.open(HorarioVendedorDialogoComponent, {
      size: 'lg',
      backdrop: 'static',
      keyboard: false
    });
    modalRef.componentInstance.codigo = fila.codigo;
    modalRef.componentInstance.tipo = fila.tipo;
    modalRef.componentInstance.nombre = fila.nombre;
    modalRef.result.then(
      (respuesta: HorarioSemanal) => {
        fila.usaBase = false;
        fila.minutosSemana = respuesta.minutosSemana;
        this.aplicarFiltro();
      },
      () => { /* descartado: sin cambios */ }
    );
  }

  async volverABase(fila: HorarioVendedorFila): Promise<void> {
    const resultado = await Swal.fire({
      title: `¿Volver al horario base? Se borrará el horario propio de ${fila.nombre}.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Volver al base',
      cancelButtonText: 'Cancelar'
    });
    if (!resultado.isConfirmed) {
      return;
    }
    this.guardando = true;
    try {
      await firstValueFrom(this.servicio.volverABase(fila.codigo, fila.tipo));
    } catch (err) {
      this.guardando = false;
      mostrarErrorToast(mensajeError(err, `No se pudo volver al horario base de ${fila.nombre}`));
      return;
    }
    fila.usaBase = true;
    this.aplicarFiltro();
    try {
      const base = await firstValueFrom(this.servicio.obtenerBase());
      fila.minutosSemana = base.minutosSemana;
      this.aplicarFiltro();
    } catch {
      // El borrado ya se hizo: se recarga la lista para no mostrar un total desactualizado.
      this.recargarLista();
    } finally {
      this.guardando = false;
    }
  }

  private recargarLista(): void {
    this.servicio.listarVendedores().subscribe({
      next: filas => {
        this.vendedores = filas;
        this.aplicarFiltro();
      },
      error: () => mostrarErrorToast('El horario volvió al base, pero no se pudo actualizar la lista')
    });
  }
}
