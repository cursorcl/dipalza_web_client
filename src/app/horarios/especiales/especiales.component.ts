import { Component, HostListener, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { DatatableComponent, NgxDatatableModule } from '@swimlane/ngx-datatable';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';

import { mensajeError, mostrarErrorToast } from '../../usuarios/toast.util';
import { fechaLocal, formatearFecha } from '../formato-horarios';
import { EspecialDialogoComponent } from '../especial-dialogo/especial-dialogo.component';
import { HorariosService } from '../horarios.service';
import { HorarioEspecial, HorarioVendedorFila } from '../models/horarios.models';

/** Administra los horarios especiales: reemplazan el horario normal de un vendedor en una fecha puntual. */
@Component({
  selector: 'app-especiales',
  imports: [FormsModule, NgxDatatableModule],
  templateUrl: './especiales.component.html'
})
export class EspecialesComponent implements OnInit {
  readonly maxMotivo = 120;
  readonly formatearFecha = formatearFecha;

  vendedores: HorarioVendedorFila[] = [];
  /** Lista completa del rango (fuente del filtro); `rows` es lo que muestra la tabla. */
  especiales: HorarioEspecial[] = [];
  rows: HorarioEspecial[] = [];
  filtro = '';
  reorderable = true;
  scrollBarHorizontal = window.innerWidth < 1200;
  @ViewChild('table') table?: DatatableComponent;
  cargando = true;
  ocupado = false;

  desde = '';
  hasta = '';
  filtroVendedor: HorarioVendedorFila | null = null;

  private servicio = inject(HorariosService);
  private modalService = inject(NgbModal);
  private cargaActual?: Subscription;

  constructor() {
    const hoy = new Date();
    this.desde = fechaLocal(hoy);
    this.hasta = fechaLocal(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 30));
  }

  ngOnInit(): void {
    this.servicio.listarVendedores().subscribe({
      next: filas => {
        this.vendedores = filas;
        this.aplicarFiltro();
      },
      error: err => mostrarErrorToast(mensajeError(err, 'No se pudieron cargar los vendedores'))
    });
    this.cargar();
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

  private aplicarFiltro(): void {
    const v = this.filtro;
    this.rows = this.especiales.filter(e =>
      !v || this.nombreVendedor(e).toLowerCase().includes(v) || (e.motivo ?? '').toLowerCase().includes(v));
  }

  cambiarVendedorFiltro(v: HorarioVendedorFila | null): void {
    this.filtroVendedor = v;
    this.cargar();
  }

  cambiarRango(): void {
    if (this.desde && this.hasta) {
      this.cargar();
    }
  }

  nombreVendedor(e: HorarioEspecial): string {
    return this.vendedores.find(v => v.codigo === e.codigo && v.tipo === e.tipo)?.nombre ?? e.codigo;
  }

  textoHorario(e: HorarioEspecial): string {
    return e.trabaja ? `${e.entrada}–${e.salida}` : 'No trabaja';
  }

  agregar(): void {
    this.abrirDialogo();
  }

  editar(e: HorarioEspecial): void {
    this.abrirDialogo(e);
  }

  private abrirDialogo(especial?: HorarioEspecial): void {
    const modalRef = this.modalService.open(EspecialDialogoComponent, {
      size: 'lg',
      backdrop: 'static',
      keyboard: false
    });
    modalRef.componentInstance.vendedores = this.vendedores;
    modalRef.componentInstance.especial = especial;
    modalRef.result.then(
      () => this.cargar(),
      () => { /* descartado: sin cambios */ }
    );
  }

  async quitar(e: HorarioEspecial): Promise<void> {
    const resultado = await Swal.fire({
      title: `¿Quitar el horario especial de ${this.nombreVendedor(e)} del ${formatearFecha(e.fecha)}? Ese día volverá a regir su horario normal.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Quitar',
      cancelButtonText: 'Cancelar'
    });
    if (!resultado.isConfirmed) {
      return;
    }
    this.ocupado = true;
    this.servicio.quitarEspecial(e.codigo, e.tipo, e.fecha).subscribe({
      next: () => {
        this.ocupado = false;
        this.cargar();
      },
      error: err => {
        this.ocupado = false;
        mostrarErrorToast(mensajeError(err, 'No se pudo quitar el horario especial'));
      }
    });
  }

  private cargar(): void {
    // Solo cuenta la última carga: se cancela la anterior para que una respuesta vieja no pise la lista.
    this.cargaActual?.unsubscribe();
    this.cargando = true;
    const v = this.filtroVendedor;
    this.cargaActual = this.servicio.listarEspeciales(this.desde, this.hasta, v?.codigo, v?.tipo).subscribe({
      next: filas => {
        this.especiales = filas;
        this.aplicarFiltro();
        this.cargando = false;
      },
      error: err => {
        this.especiales = [];
        this.aplicarFiltro();
        this.cargando = false;
        mostrarErrorToast(mensajeError(err, 'No se pudieron cargar los horarios especiales'));
      }
    });
  }
}
