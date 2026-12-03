import { Component, HostListener, OnInit, ViewChild, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatatableComponent, Group, NgxDatatableModule } from '@swimlane/ngx-datatable';
import { firstValueFrom, forkJoin } from 'rxjs';
import Swal from 'sweetalert2';

import { mostrarErrorToast } from '../usuarios/toast.util';
import { Conduccion, RutaConduccion, RutasConduccionService } from './rutas-conduccion.service';

const FORMATO_CLP = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

/**
 * Consola admin: conducción (flete) de cada ruta y conducción por defecto de las rutas nuevas.
 * El valor de la conducción viene de Mastersoft y aquí solo se muestra.
 */
@Component({
  selector: 'app-rutas-conduccion',
  imports: [RouterLink, NgxDatatableModule],
  templateUrl: './rutas-conduccion.component.html',
  styleUrl: './rutas-conduccion.component.scss'
})
export class RutasConduccionComponent implements OnInit {
  /** Lista completa (fuente del filtro); `rows` es lo que muestra la tabla. */
  rutas: RutaConduccion[] = [];
  rows: RutaConduccion[] = [];
  filtro = '';
  reorderable = true;
  scrollBarHorizontal = window.innerWidth < 1200;
  @ViewChild('table') table?: DatatableComponent;
  conducciones: Conduccion[] = [];
  porDefecto: string | null = null;
  cargando = true;
  guardando = new Set<string>();

  private servicio = inject(RutasConduccionService);

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    forkJoin({
      rutas: this.servicio.listarRutas(),
      conducciones: this.servicio.listarConducciones(),
      porDefecto: this.servicio.obtenerPorDefecto()
    }).subscribe({
      next: ({ rutas, conducciones, porDefecto }) => {
        this.rutas = rutas;
        this.aplicarFiltro();
        this.conducciones = conducciones;
        this.porDefecto = porDefecto;
        this.cargando = false;
      },
      error: () => {
        this.cargando = false;
        mostrarErrorToast('No se pudieron cargar las rutas y conducciones');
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

  private aplicarFiltro(): void {
    const v = this.filtro;
    this.rows = this.rutas.filter(r =>
      !v || r.codigo.toLowerCase().includes(v) || (r.descripcion ?? '').toLowerCase().includes(v));
  }

  /** Destaca la ruta sin flete asociado para que no pase inadvertida. */
  readonly claseFila = (fila: RutaConduccion | Group<RutaConduccion>): Record<string, boolean> =>
    ({ 'sin-conduccion': 'codigoConduccion' in fila && !fila.codigoConduccion });

  formatearValor(valor: number | null): string {
    return valor == null ? '—' : FORMATO_CLP.format(valor);
  }

  async cambiarConduccion(ruta: RutaConduccion, select: HTMLSelectElement): Promise<void> {
    const anterior = ruta.codigoConduccion;
    const nuevo = select.value || null;
    if (nuevo === anterior) return;

    this.guardando.add(ruta.codigo);
    try {
      const pendientes = await firstValueFrom(this.servicio.contarVentasPendientes(ruta.codigo));
      if (pendientes > 0 && !(await this.confirmarCambio(pendientes))) {
        select.value = anterior ?? '';
        return;
      }
      const actualizada = await firstValueFrom(this.servicio.asignarConduccion(ruta.codigo, nuevo));
      Object.assign(ruta, actualizada);
    } catch {
      select.value = anterior ?? '';
      mostrarErrorToast(`No se pudo cambiar la conducción de la ruta ${ruta.codigo}`);
    } finally {
      this.guardando.delete(ruta.codigo);
    }
  }

  async cambiarPorDefecto(select: HTMLSelectElement): Promise<void> {
    const anterior = this.porDefecto;
    const nuevo = select.value || null;
    if (nuevo === anterior) return;
    try {
      await firstValueFrom(this.servicio.definirPorDefecto(nuevo));
      this.porDefecto = nuevo;
    } catch {
      select.value = anterior ?? '';
      mostrarErrorToast('No se pudo guardar la conducción por defecto');
    }
  }

  private async confirmarCambio(pendientes: number): Promise<boolean> {
    const ventas = pendientes === 1 ? '1 venta sin facturar' : `${pendientes} ventas sin facturar`;
    const resultado = await Swal.fire({
      icon: 'warning',
      title: '¿Cambiar el flete de la ruta?',
      text: `Esta ruta tiene ${ventas} que se facturarán con el nuevo flete.`,
      showCancelButton: true,
      confirmButtonText: 'Cambiar flete',
      cancelButtonText: 'Cancelar'
    });
    return resultado.isConfirmed;
  }
}
