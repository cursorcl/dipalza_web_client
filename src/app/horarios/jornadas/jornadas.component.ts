import { Component, HostListener, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatatableComponent, NgxDatatableModule } from '@swimlane/ngx-datatable';
import { Subscription } from 'rxjs';

import { mensajeError, mostrarErrorToast } from '../../usuarios/toast.util';
import { fechaLocal, formatearFecha, formatearHora, formatearMinutos, textoOrigen } from '../formato-horarios';
import { HorariosService } from '../horarios.service';
import { HorarioVendedorFila, JornadaFila } from '../models/horarios.models';

export type EstadoJornada = 'SIN_ACTIVIDAD' | 'EN_CURSO' | 'COMPLETA';

/** Diferencia (min) bajo la cual las horas reales se consideran por debajo de lo programado; solo visual. */
const TOLERANCIA_MINUTOS = 30;
const MAX_DIAS_RANGO = 62;

/** Convierte 'yyyy-MM-dd' en días absolutos usando componentes locales (sin desfases de zona horaria ni DST). */
function diasDeFecha(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) {
    return null;
  }
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000;
}

/** Jornadas registradas por vendedor y día, frente a lo programado. */
@Component({
  selector: 'app-jornadas',
  imports: [FormsModule, NgxDatatableModule],
  templateUrl: './jornadas.component.html'
})
export class JornadasComponent implements OnInit {
  readonly formatearFecha = formatearFecha;
  readonly formatearHora = formatearHora;
  readonly formatearMinutos = formatearMinutos;
  readonly textoOrigen = textoOrigen;

  vendedores: HorarioVendedorFila[] = [];
  /** Lista completa del rango (fuente del filtro); `rows` es lo que muestra la tabla. */
  jornadas: JornadaFila[] = [];
  rows: JornadaFila[] = [];
  filtro = '';
  reorderable = true;
  scrollBarHorizontal = window.innerWidth < 1200;
  @ViewChild('table') table?: DatatableComponent;
  cargando = false;

  desde = '';
  hasta = '';
  filtroVendedor: HorarioVendedorFila | null = null;

  private servicio = inject(HorariosService);
  private cargaActual?: Subscription;

  constructor() {
    const hoy = new Date();
    this.hasta = fechaLocal(hoy);
    // Últimos 7 días inclusive: hoy − 6 hasta hoy.
    this.desde = fechaLocal(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 6));
  }

  ngOnInit(): void {
    this.servicio.listarVendedores().subscribe({
      next: filas => (this.vendedores = filas),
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
    this.rows = this.jornadas.filter(f => !v || f.nombre.toLowerCase().includes(v));
  }

  /** 1..62 días inclusive y desde ≤ hasta. */
  get rangoValido(): boolean {
    const d = diasDeFecha(this.desde);
    const h = diasDeFecha(this.hasta);
    if (d === null || h === null) {
      return false;
    }
    const dias = h - d + 1;
    return dias >= 1 && dias <= MAX_DIAS_RANGO;
  }

  /** Solo se avisa cuando ambas fechas están completas pero el rango no es válido. */
  get mostrarErrorRango(): boolean {
    return !!this.desde && !!this.hasta && !this.rangoValido;
  }

  cambiarVendedorFiltro(v: HorarioVendedorFila | null): void {
    this.filtroVendedor = v;
    this.cargar();
  }

  cambiarRango(): void {
    this.cargar();
  }

  estadoJornada(f: JornadaFila): EstadoJornada {
    if (f.inicio == null) {
      return 'SIN_ACTIVIDAD';
    }
    return f.termino == null ? 'EN_CURSO' : 'COMPLETA';
  }

  textoProgramado(f: JornadaFila): string {
    return f.trabajaProgramado ? `${f.entradaProgramada}–${f.salidaProgramada}` : 'No trabajaba';
  }

  /** Horas reales claramente bajo lo programado. Sin dato (null) no se marca. */
  realesBajoLoProgramado(f: JornadaFila): boolean {
    return f.minutosReales != null && f.minutosReales < f.minutosProgramados - TOLERANCIA_MINUTOS;
  }

  private cargar(): void {
    // Solo cuenta la última carga: se cancela la anterior para que una respuesta vieja no pise la lista.
    this.cargaActual?.unsubscribe();
    if (!this.rangoValido) {
      this.jornadas = [];
      this.aplicarFiltro();
      this.cargando = false;
      return;
    }
    this.cargando = true;
    const v = this.filtroVendedor;
    this.cargaActual = this.servicio.listarJornadas(this.desde, this.hasta, v?.codigo, v?.tipo).subscribe({
      next: filas => {
        this.jornadas = filas;
        this.aplicarFiltro();
        this.cargando = false;
      },
      error: err => {
        this.jornadas = [];
        this.aplicarFiltro();
        this.cargando = false;
        mostrarErrorToast(mensajeError(err, 'No se pudieron cargar las jornadas'));
      }
    });
  }
}
