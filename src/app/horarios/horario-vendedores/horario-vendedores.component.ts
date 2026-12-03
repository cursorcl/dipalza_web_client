import { Component, HostListener, OnInit, ViewChild, inject } from '@angular/core';
import { DatatableComponent, NgxDatatableModule } from '@swimlane/ngx-datatable';
import { Subscription, firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';

import { mensajeError, mostrarErrorToast, mostrarExitoToast } from '../../usuarios/toast.util';
import { LIMITE_SEMANAL_MINUTOS, formatearMinutos } from '../formato-horarios';
import { HorariosService } from '../horarios.service';
import { DiaHorario, HorarioSemanal, HorarioVendedorFila } from '../models/horarios.models';
import { SemanaEditorComponent } from '../semana-editor/semana-editor.component';

/** Lista los vendedores con su horario efectivo y permite editar el horario propio o volver al base. */
@Component({
  selector: 'app-horario-vendedores',
  imports: [NgxDatatableModule, SemanaEditorComponent],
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
  editando: HorarioVendedorFila | null = null;
  /** Referencia estable para el editor: solo se reasigna al cargar o tras guardar. */
  diasEditando: DiaHorario[] = [];
  guardando = false;

  private servicio = inject(HorariosService);
  private cargaEdicion?: Subscription;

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
    // Solo cuenta el último vendedor pedido: se cancela la carga anterior.
    this.cargaEdicion?.unsubscribe();
    this.cargaEdicion = this.servicio.obtenerVendedor(fila.codigo, fila.tipo).subscribe({
      next: horario => {
        this.editando = fila;
        this.diasEditando = horario.dias;
      },
      error: err => mostrarErrorToast(mensajeError(err, `No se pudo cargar el horario de ${fila.nombre}`))
    });
  }

  cancelarEdicion(): void {
    this.cargaEdicion?.unsubscribe();
    this.editando = null;
    this.diasEditando = [];
  }

  guardar(horario: HorarioSemanal): void {
    const fila = this.editando;
    if (!fila) {
      return;
    }
    this.guardando = true;
    this.servicio.guardarVendedor(fila.codigo, fila.tipo, horario).subscribe({
      next: respuesta => {
        fila.usaBase = false;
        fila.minutosSemana = respuesta.minutosSemana;
        if (this.editando === fila) {
          this.diasEditando = respuesta.dias;
        }
        this.aplicarFiltro();
        this.guardando = false;
        mostrarExitoToast(`Horario de ${fila.nombre} guardado`);
      },
      error: err => {
        this.guardando = false;
        mostrarErrorToast(mensajeError(err, `No se pudo guardar el horario de ${fila.nombre}`));
      }
    });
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
    // Una carga de edición pendiente no debe reabrir el editor tras borrar el horario propio.
    this.cargaEdicion?.unsubscribe();
    try {
      await firstValueFrom(this.servicio.volverABase(fila.codigo, fila.tipo));
    } catch (err) {
      mostrarErrorToast(mensajeError(err, `No se pudo volver al horario base de ${fila.nombre}`));
      return;
    }
    fila.usaBase = true;
    this.aplicarFiltro();
    if (this.editando === fila) {
      this.cancelarEdicion();
    }
    try {
      const base = await firstValueFrom(this.servicio.obtenerBase());
      fila.minutosSemana = base.minutosSemana;
      this.aplicarFiltro();
    } catch {
      // El borrado ya se hizo: se recarga la lista para no mostrar un total desactualizado.
      this.recargarLista();
    }
  }

  private recargarLista(): void {
    this.servicio.listarVendedores().subscribe({
      next: filas => {
        this.vendedores = filas;
        this.aplicarFiltro();
        if (this.editando) {
          const e = this.editando;
          this.editando = filas.find(f => f.codigo === e.codigo && f.tipo === e.tipo) ?? null;
        }
      },
      error: () => mostrarErrorToast('El horario volvió al base, pero no se pudo actualizar la lista')
    });
  }
}
