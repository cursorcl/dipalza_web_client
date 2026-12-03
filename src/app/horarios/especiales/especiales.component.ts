import { Component, HostListener, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatatableComponent, NgxDatatableModule } from '@swimlane/ngx-datatable';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';

import { mensajeError, mostrarErrorToast, mostrarExitoToast } from '../../usuarios/toast.util';
import { HORARIO_BASE_ENTRADA, HORARIO_BASE_SALIDA, fechaLocal, formatearFecha, tramoValido } from '../formato-horarios';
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

  editando = false;
  formVendedor: HorarioVendedorFila | null = null;
  formFecha = '';
  formTrabaja = true;
  formEntrada = HORARIO_BASE_ENTRADA;
  formSalida = HORARIO_BASE_SALIDA;
  formMotivo = '';

  private servicio = inject(HorariosService);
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

  editar(e: HorarioEspecial): void {
    this.editando = true;
    this.formVendedor = this.vendedores.find(v => v.codigo === e.codigo && v.tipo === e.tipo)
      ?? { codigo: e.codigo, tipo: e.tipo, nombre: e.codigo, usaBase: true, minutosSemana: 0 };
    this.formFecha = e.fecha;
    this.formTrabaja = e.trabaja;
    this.formEntrada = e.entrada ?? '';
    this.formSalida = e.salida ?? '';
    this.formMotivo = e.motivo ?? '';
  }

  cancelarEdicion(): void {
    this.limpiarFormulario();
  }

  guardar(): void {
    if (!this.puedeGuardar || this.ocupado || !this.formVendedor) {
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
    this.ocupado = true;
    this.servicio.guardarEspecial(cuerpo).subscribe({
      next: () => {
        this.ocupado = false;
        mostrarExitoToast('Horario especial guardado');
        this.limpiarFormulario();
        this.cargar();
      },
      error: err => {
        this.ocupado = false;
        mostrarErrorToast(mensajeError(err, 'No se pudo guardar el horario especial'));
      }
    });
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
        if (this.editando && this.formVendedor?.codigo === e.codigo && this.formVendedor.tipo === e.tipo
          && this.formFecha === e.fecha) {
          this.limpiarFormulario();
        }
        this.cargar();
      },
      error: err => {
        this.ocupado = false;
        mostrarErrorToast(mensajeError(err, 'No se pudo quitar el horario especial'));
      }
    });
  }

  private limpiarFormulario(): void {
    this.editando = false;
    this.formVendedor = null;
    this.formFecha = '';
    this.formTrabaja = true;
    this.formEntrada = HORARIO_BASE_ENTRADA;
    this.formSalida = HORARIO_BASE_SALIDA;
    this.formMotivo = '';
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
