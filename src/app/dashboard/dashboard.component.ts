import { formatDate, formatNumber } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { EMPTY, Subject, catchError, forkJoin, interval, of, switchMap, tap } from 'rxjs';
import { formatearPesos } from 'app/metas/formato-metas';
import { graficoDiario, graficoMensual, graficoVendedores } from 'app/metas/graficos-metas';
import { MetaService } from 'app/metas/meta.service';
import { MetaVendedorFila, TableroEquipo, TableroMeta } from 'app/metas/models/meta.models';
import { DashboardService } from './dashboard.service';
import { DashboardMes } from './models/dashboard.models';

const LOCALE = 'es-CL';
const REFRESCO_MS = 300_000;

/**
 * Dashboard del dueño (reemplaza a la pantalla de Metas): vendido vs meta, facturas emitidas, clientes atendidos,
 * meta y vendido por vendedor, y ventas por día y de los últimos 12 meses, todo del mes elegido.
 */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, FormsModule, BaseChartDirective],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {

  /** Mes elegido, 'yyyy-MM'; no se permiten meses futuros. */
  mes = mesActual();
  readonly mesMaximo = mesActual();
  datos: DashboardMes | null = null;
  cargando = true;
  error: string | null = null;

  tablero: TableroEquipo | null = null;
  errorMetas: string | null = null;
  seleccionado: MetaVendedorFila | null = null;
  /** Tablero que alimenta los gráficos de día y de 12 meses: el del vendedor elegido o el del equipo. */
  tableroGraficos: TableroMeta | null = null;
  errorGraficos: string | null = null;
  cargandoGraficos = false;
  configVendedores: ChartConfiguration<'bar'> | null = null;
  configDiario: ChartConfiguration<'bar' | 'line'> | null = null;
  configMensual: ChartConfiguration<'bar' | 'line'> | null = null;

  readonly formatearPesos = formatearPesos;

  private servicio = inject(DashboardService);
  private metaService = inject(MetaService);
  private destroyRef = inject(DestroyRef);
  private tableroVendedor: TableroMeta | null = null;
  // switchMap descarta la respuesta anterior si llega una carga nueva (cambio de mes, refresco o botón).
  private carga$ = new Subject<void>();
  private cargaVendedor$ = new Subject<MetaVendedorFila | null>();

  constructor() {
    this.carga$
      .pipe(
        tap(() => { this.cargando = true; this.error = null; this.errorMetas = null; }),
        switchMap(() => forkJoin({
          datos: this.servicio.mes(this.mes).pipe(catchError(() => {
            this.error = 'No se pudo cargar el dashboard.';
            return of(null);
          })),
          tablero: this.metaService.tableroEquipo(this.mes).pipe(catchError(() => {
            this.errorMetas = 'No se pudieron cargar las metas.';
            return of(null);
          }))
        })),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ datos, tablero }) => {
        this.datos = datos;
        this.tablero = tablero;
        this.configVendedores = tablero ? graficoVendedores(tablero.vendedores, f => this.seleccionar(f)) : null;
        this.cargando = false;
        this.actualizarGraficos();
      });

    this.cargaVendedor$
      .pipe(
        switchMap(fila => fila
          ? this.metaService.tableroVendedor(fila.codigo, fila.tipo, this.mes).pipe(catchError(() => of(null)))
          : EMPTY),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(tablero => {
        this.tableroVendedor = tablero;
        this.errorGraficos = tablero ? null : 'No se pudo cargar el vendedor.';
        this.cargandoGraficos = false;
        this.actualizarGraficos();
      });

    interval(REFRESCO_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.cargar());
  }

  ngOnInit(): void {
    this.cargar();
  }

  /** Recarga los indicadores, las metas y, si hay un vendedor elegido, su tablero. */
  cargar(): void {
    this.carga$.next();
    if (this.seleccionado) {
      this.cargandoGraficos = true;
      this.cargaVendedor$.next(this.seleccionado);
    }
  }

  alCambiarMes(): void {
    if (/^\d{4}-\d{2}$/.test(this.mes ?? '')) {
      this.cargar();
    }
  }

  seleccionar(fila: MetaVendedorFila): void {
    if (this.seleccionado?.codigo === fila.codigo && this.seleccionado?.tipo === fila.tipo) {
      return;
    }
    this.seleccionado = fila;
    this.tableroVendedor = null;
    this.errorGraficos = null;
    this.cargandoGraficos = true;
    this.actualizarGraficos();
    this.cargaVendedor$.next(fila);
  }

  verEquipo(): void {
    this.seleccionado = null;
    this.tableroVendedor = null;
    this.errorGraficos = null;
    this.cargandoGraficos = false;
    this.cargaVendedor$.next(null);
    this.actualizarGraficos();
  }

  /** Selector de vendedor (alternativa con teclado al clic en el gráfico): '' = todo el equipo. */
  alElegirVendedor(clave: string): void {
    const fila = this.tablero?.vendedores.find(f => this.clave(f) === clave);
    if (fila) {
      this.seleccionar(fila);
    } else {
      this.verEquipo();
    }
  }

  clave(f: MetaVendedorFila): string {
    return `${f.codigo}|${f.tipo}`;
  }

  get claveSeleccionada(): string {
    return this.seleccionado ? this.clave(this.seleccionado) : '';
  }

  get nombreSeleccionado(): string {
    return this.seleccionado ? (this.seleccionado.nombre ?? this.seleccionado.codigo) : 'Todo el equipo';
  }

  private actualizarGraficos(): void {
    const nuevo = this.seleccionado ? this.tableroVendedor : (this.tablero?.equipo ?? null);
    if (nuevo === this.tableroGraficos) {
      return;
    }
    this.tableroGraficos = nuevo;
    this.configDiario = nuevo ? graficoDiario(nuevo) : null;
    this.configMensual = nuevo ? graficoMensual(nuevo) : null;
  }

  /** "diciembre 2026". */
  get mesTexto(): string {
    const [anio, m] = (this.datos?.mes ?? this.mes).split('-').map(Number);
    return formatDate(new Date(anio, m - 1, 1), 'MMMM y', LOCALE);
  }

  /** Hay meta si está cargada y es mayor que 0 (mismo criterio que la pantalla de Metas). */
  tieneMeta(meta: number | null): meta is number {
    return meta !== null && meta > 0;
  }

  /** "78 %" o "112,5 %". */
  porcentaje(avance: number): string {
    return `${formatNumber(avance, LOCALE, '1.0-1')} %`;
  }

  /** Ancho de la barra: el avance limitado a 0..100. */
  anchoBarra(avance: number): number {
    return Math.min(100, Math.max(0, avance));
  }

  cantidad(n: number): string {
    return formatNumber(n, LOCALE, '1.0-0');
  }
}

function mesActual(): string {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
}
