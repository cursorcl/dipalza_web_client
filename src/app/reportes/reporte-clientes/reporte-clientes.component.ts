import { Component, DestroyRef, HostListener, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { NgbDropdownModule, NgbNavModule, NgbPopoverModule } from '@ng-bootstrap/ng-bootstrap';
import { DatatableComponent, NgxDatatableModule } from '@swimlane/ngx-datatable';
import { Subject, catchError, debounceTime, of, switchMap, tap } from 'rxjs';
import { VendedorService } from 'app/mapa/vendedor.service';
import { VendedorDTO } from 'app/mapa/models/model';
import { RutaConduccion, RutasConduccionService } from 'app/rutas-conduccion/rutas-conduccion.service';
import { formatearPesos } from 'app/metas/formato-metas';
import { ReporteClientesService } from '../reporte-clientes.service';
import { ClienteMes, ReporteClientesMes } from '../models/reporte-clientes.models';
import { colorVendedor } from 'app/mapa/vendor-color';
import { COLOR_NEUTRO, graficoSemanal } from '../grafico-semanal';
import { generarPdfReporteClientes } from '../documento-reporte-clientes';
import { GrupoVendedorMes, agruparPorVendedor, etiquetaVendedor, filasMes, formatearFecha, vendedoresUnicos } from '../agrupar-reporte';

const DEBOUNCE_CLIENTE_MS = 400;
const SEMANAS_POR_DEFECTO = 12;

@Component({
  selector: 'app-reporte-clientes',
  imports: [RouterLink, FormsModule, NgbNavModule, NgbDropdownModule, NgbPopoverModule, NgxDatatableModule, BaseChartDirective],
  templateUrl: './reporte-clientes.component.html',
  styleUrl: './reporte-clientes.component.scss'
})
export class ReporteClientesComponent implements OnInit {

  activa = 1;
  mes = mesActual();
  vendedor = '';
  ruta = '';
  cliente = '';
  /** Texto visible del filtro cliente (el filtro enviado, `cliente`, se actualiza tras el debounce). */
  textoCliente = '';

  /** Estado de la pestaña 2 (vive aquí porque ngbNav destruye el contenido oculto). */
  vendedorSemanal = '';
  semanas = SEMANAS_POR_DEFECTO;
  readonly opcionesSemanas = [12, 26, 52];
  configSemanal: ChartConfiguration<'line'> | null = null;
  cargandoSemanal = true;
  errorSemanal: string | null = null;

  vendedores: VendedorDTO[] = [];
  rutas: RutaConduccion[] = [];

  reporte: ReporteClientesMes | null = null;
  grupos: GrupoVendedorMes[] = [];
  cargando = true;
  error: string | null = null;
  scrollBarHorizontal = window.innerWidth < 1200;

  readonly formatearPesos = formatearPesos;
  readonly formatearFecha = formatearFecha;
  readonly etiquetaVendedor = etiquetaVendedor;
  /** Altura del detalle: encabezado más una línea por venta (ngx-datatable lo deja en 0 por defecto). */
  readonly alturaDetalle = (fila?: ClienteMes): number => 48 + (fila?.ventas.length ?? 0) * 33;

  private servicio = inject(ReporteClientesService);
  private vendedorService = inject(VendedorService);
  private rutasService = inject(RutasConduccionService);
  private destroyRef = inject(DestroyRef);

  private carga$ = new Subject<void>();
  private cliente$ = new Subject<string>();
  private semanal$ = new Subject<void>();

  constructor() {
    // switchMap descarta la respuesta anterior si llega una carga nueva.
    this.carga$
      .pipe(
        tap(() => { this.cargando = true; this.error = null; }),
        switchMap(() => {
          if (!/^\d{4}-\d{2}$/.test(this.mes ?? '')) {
            this.error = 'Seleccione un mes';
            return of(null);
          }
          return this.servicio.mes({
            mes: this.mes, vendedor: this.vendedor, ruta: this.ruta, cliente: this.cliente
          }).pipe(catchError(() => {
            this.error = 'No se pudo cargar el reporte.';
            return of(null);
          }));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(r => {
        this.reporte = r;
        this.cargando = false;
        this.grupos = r ? agruparPorVendedor(r, filasMes(r)) : [];
      });

    this.semanal$
      .pipe(
        tap(() => { this.cargandoSemanal = true; this.errorSemanal = null; }),
        switchMap(() => {
          const [desde, hasta] = rangoSemanas(this.semanas);
          return this.servicio.semanal(desde, hasta, this.vendedorSemanal || undefined).pipe(catchError(() => {
            this.errorSemanal = 'No se pudo cargar la evolución semanal.';
            return of(null);
          }));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(puntos => {
        this.configSemanal = puntos ? graficoSemanal(puntos, this.colorSemanal) : null;
        this.cargandoSemanal = false;
      });

    this.cliente$
      .pipe(debounceTime(DEBOUNCE_CLIENTE_MS), takeUntilDestroyed(this.destroyRef))
      .subscribe(texto => {
        this.cliente = texto;
        this.carga$.next();
      });
  }

  ngOnInit(): void {
    this.vendedorService.getVendedores()
      .pipe(catchError(() => of([] as VendedorDTO[])), takeUntilDestroyed(this.destroyRef))
      .subscribe(v => this.vendedores = vendedoresUnicos(v));
    this.rutasService.listarRutas()
      .pipe(catchError(() => of([] as RutaConduccion[])), takeUntilDestroyed(this.destroyRef))
      .subscribe(r => this.rutas = r);
    this.carga$.next();
    this.semanal$.next();
  }

  alCambiarFiltro(): void {
    this.carga$.next();
  }

  alCambiarSemanal(): void {
    this.semanal$.next();
  }

  alEscribirCliente(texto: string): void {
    this.textoCliente = texto;
    this.cliente$.next(texto);
  }

  /** Elige el vendedor de la evolución semanal ('' = todos) y recarga el gráfico. */
  elegirVendedorSemanal(codigo: string): void {
    this.vendedorSemanal = codigo;
    this.alCambiarSemanal();
  }

  /** Color de las líneas: el del vendedor elegido (igual que en el mapa) o el neutro con "Todos". */
  get colorSemanal(): string {
    const v = this.vendedores.find(x => x.codigo === this.vendedorSemanal);
    return v ? colorVendedor(this.vendedores, v.codigo, v.tipo) : COLOR_NEUTRO;
  }

  colorDe(v: VendedorDTO): string {
    return colorVendedor(this.vendedores, v.codigo, v.tipo);
  }

  get vendedorSemanalSeleccionado(): VendedorDTO | undefined {
    return this.vendedores.find(x => x.codigo === this.vendedorSemanal);
  }

  get puedeExportar(): boolean {
    return !this.cargando && !!this.reporte && this.reporte.vendedores.length > 0;
  }

  /** Descarga el reporte completo del servidor. */
  exportarPdf(): void {
    if (!this.puedeExportar || !this.reporte) {
      return;
    }
    const filtros: string[] = [];
    if (this.vendedor) {
      const v = this.vendedores.find(x => x.codigo === this.vendedor);
      filtros.push(`Vendedor: ${v ? `${v.codigo} · ${v.nombre}` : this.vendedor}`);
    }
    if (this.ruta) {
      const r = this.rutas.find(x => x.codigo === this.ruta);
      filtros.push(`Ruta: ${r ? r.descripcion : this.ruta}`);
    }
    if (this.cliente) {
      filtros.push(`Cliente: ${this.cliente}`);
    }
    generarPdfReporteClientes(this.reporte, filtros.join(' | ')).save(`clientes-por-vendedor-${this.reporte.mes}.pdf`);
  }

  alternarDetalle(tabla: DatatableComponent, fila: ClienteMes): void {
    tabla.rowDetail.toggleExpandRow(fila);
  }

  @HostListener('window:resize')
  alCambiarTamano(): void {
    this.scrollBarHorizontal = window.innerWidth < 1200;
  }
}

/** Mes actual en hora local, 'yyyy-MM'. */
function mesActual(): string {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
}

function iso(fecha: Date): string {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
}

/** [desde, hasta] en 'yyyy-MM-dd': termina en el lunes de la semana actual (hora local) y abarca `semanas` semanas. */
function rangoSemanas(semanas: number): [string, string] {
  const hoy = new Date();
  const lunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  lunes.setDate(lunes.getDate() - ((lunes.getDay() + 6) % 7));
  const inicio = new Date(lunes);
  inicio.setDate(inicio.getDate() - (semanas - 1) * 7);
  return [iso(inicio), iso(lunes)];
}
