import { Component, HostListener, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatatableComponent, NgxDatatableModule } from '@swimlane/ngx-datatable';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';

import { mensajeError, mostrarAvisoToast, mostrarErrorToast, mostrarExitoToast } from '../../usuarios/toast.util';
import { formatearFecha, nombreDiaSemana, textoOrigen } from '../formato-horarios';
import { HorariosService } from '../horarios.service';
import { Feriado } from '../models/horarios.models';

/** Administra los feriados por año: lista, alta manual, baja e importación desde la API externa. */
@Component({
  selector: 'app-feriados',
  imports: [FormsModule, NgxDatatableModule],
  templateUrl: './feriados.component.html'
})
export class FeriadosComponent implements OnInit {
  readonly anios: number[] = [];
  anio = new Date().getFullYear();
  /** Lista completa del año (fuente del filtro); `rows` es lo que muestra la tabla. */
  feriados: Feriado[] = [];
  rows: Feriado[] = [];
  filtro = '';
  reorderable = true;
  scrollBarHorizontal = window.innerWidth < 1200;
  @ViewChild('table') table?: DatatableComponent;
  cargando = true;
  ocupado = false;
  nuevaFecha = '';
  nuevaDescripcion = '';
  readonly maxDescripcion = 80;

  readonly formatearFecha = formatearFecha;
  readonly nombreDiaSemana = nombreDiaSemana;
  readonly textoOrigen = textoOrigen;

  private servicio = inject(HorariosService);
  private cargaActual?: Subscription;

  constructor() {
    this.anios = [this.anio - 1, this.anio, this.anio + 1];
  }

  ngOnInit(): void {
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
    this.rows = this.feriados.filter(f => !v || f.descripcion.toLowerCase().includes(v));
  }

  cambiarAnio(anio: number): void {
    this.anio = Number(anio);
    this.cargar();
  }

  get puedeAgregar(): boolean {
    const d = this.nuevaDescripcion.trim();
    return !!this.nuevaFecha && d.length > 0 && d.length <= this.maxDescripcion;
  }

  agregar(): void {
    if (!this.puedeAgregar) {
      return;
    }
    const fecha = this.nuevaFecha;
    this.ocupado = true;
    this.servicio.guardarFeriado(fecha, this.nuevaDescripcion.trim()).subscribe({
      next: () => {
        this.ocupado = false;
        this.nuevaDescripcion = '';
        mostrarExitoToast('Feriado guardado');
        const anioFecha = Number(fecha.substring(0, 4));
        if (anioFecha && anioFecha !== this.anio) {
          this.anio = anioFecha;
          if (!this.anios.includes(anioFecha)) {
            this.anios.push(anioFecha);
            this.anios.sort((a, b) => a - b);
          }
        }
        this.cargar();
      },
      error: err => {
        this.ocupado = false;
        mostrarErrorToast(mensajeError(err, 'No se pudo guardar el feriado'));
      }
    });
  }

  importar(): void {
    const anio = this.anio;
    this.ocupado = true;
    this.servicio.importarFeriados(anio).subscribe({
      next: agregados => {
        this.ocupado = false;
        if (agregados > 0) {
          mostrarExitoToast(agregados === 1 ? 'Se agregó 1 feriado.' : `Se agregaron ${agregados} feriados.`);
        } else {
          mostrarAvisoToast(`No había feriados nuevos para ${anio}.`);
        }
        this.cargar();
      },
      error: err => {
        this.ocupado = false;
        mostrarErrorToast(mensajeError(err, 'No se pudieron importar los feriados'));
      }
    });
  }

  async quitar(f: Feriado): Promise<void> {
    const resultado = await Swal.fire({
      title: `¿Quitar el feriado del ${formatearFecha(f.fecha)}? Los vendedores podrán trabajar ese día y la importación automática no lo volverá a agregar.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Quitar',
      cancelButtonText: 'Cancelar'
    });
    if (!resultado.isConfirmed) {
      return;
    }
    this.ocupado = true;
    this.servicio.quitarFeriado(f.fecha).subscribe({
      next: () => {
        this.ocupado = false;
        this.cargar();
      },
      error: err => {
        this.ocupado = false;
        mostrarErrorToast(mensajeError(err, 'No se pudo quitar el feriado'));
      }
    });
  }

  private cargar(): void {
    // Solo cuenta la última carga: se cancela la anterior para que un año viejo no pise la lista.
    this.cargaActual?.unsubscribe();
    this.cargando = true;
    this.cargaActual = this.servicio.listarFeriados(this.anio).subscribe({
      next: filas => {
        this.feriados = filas;
        this.aplicarFiltro();
        this.cargando = false;
      },
      error: err => {
        this.feriados = [];
        this.aplicarFiltro();
        this.cargando = false;
        mostrarErrorToast(mensajeError(err, 'No se pudieron cargar los feriados'));
      }
    });
  }
}
