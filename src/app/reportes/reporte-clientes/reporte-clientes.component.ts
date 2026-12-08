import { Component, DestroyRef, ElementRef, HostListener, OnInit, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { NgbModal, NgbNavModule, NgbPopoverModule } from '@ng-bootstrap/ng-bootstrap';
import { NgxDatatableModule } from '@swimlane/ngx-datatable';
import { Subject, catchError, debounceTime, of, switchMap, tap } from 'rxjs';
import { VendedorService } from 'app/mapa/vendedor.service';
import { VendedorDTO } from 'app/mapa/models/model';
import { RutaConduccion, RutasConduccionService } from 'app/rutas-conduccion/rutas-conduccion.service';
import { formatearPesos } from 'app/metas/formato-metas';
import { ReporteClientesService } from '../reporte-clientes.service';
import { ClienteMes, ReporteClientesMes, SerieMensualVendedor, VendedorMes } from '../models/reporte-clientes.models';
import { colorVendedor } from 'app/mapa/vendor-color';
import { conAtendidos, graficoMensual, nombreSerie } from '../grafico-mensual';
import { generarPdfReporteClientes } from '../documento-reporte-clientes';
import { VentasClienteDialogComponent } from '../ventas-cliente-dialog/ventas-cliente-dialog.component';
import { GrupoVendedorMes, agruparPorVendedor, etiquetaVendedor, filasMes, formatearFecha, vendedoresUnicos } from '../agrupar-reporte';

const DEBOUNCE_CLIENTE_MS = 400;
const MESES_POR_DEFECTO = 12;
/** Alto mínimo del gráfico mensual y espacio que se deja bajo él (relleno de la tarjeta y de la página). */
const ALTO_MINIMO_GRAFICO = 320;
const MARGEN_INFERIOR_GRAFICO = 48;

/** Un vendedor en la leyenda de colores (i). */
export interface ItemLeyenda {
  codigo: string;
  nombre: string;
  color: string;
}

@Component({
  selector: 'app-reporte-clientes',
  imports: [RouterLink, FormsModule, NgbNavModule, NgbPopoverModule, NgxDatatableModule, BaseChartDirective],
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
  meses = MESES_POR_DEFECTO;
  readonly opcionesMeses = [3, 6, 12, 18, 24];
  /** Alto en px del gráfico: desde donde empieza hasta el fondo de la ventana. */
  altoGrafico = ALTO_MINIMO_GRAFICO;
  private contenedorGrafico?: ElementRef<HTMLElement>;

  /** Apila sobre los atendidos el resto de la cartera de cada vendedor. */
  mostrarCartera = false;
  seriesMensual: SerieMensualVendedor[] = [];
  configMensual: ChartConfiguration<'bar'> | null = null;
  cargandoMensual = true;
  errorMensual: string | null = null;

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

  private servicio = inject(ReporteClientesService);
  private vendedorService = inject(VendedorService);
  private rutasService = inject(RutasConduccionService);
  private destroyRef = inject(DestroyRef);
  private modal = inject(NgbModal);

  private carga$ = new Subject<void>();
  private cliente$ = new Subject<string>();
  private mensual$ = new Subject<void>();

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

    this.mensual$
      .pipe(
        tap(() => { this.cargandoMensual = true; this.errorMensual = null; }),
        switchMap(() => {
          const [desde, hasta] = rangoMeses(this.meses);
          return this.servicio.mensual(desde, hasta).pipe(catchError(() => {
            this.errorMensual = 'No se pudo cargar la evolución mensual.';
            return of(null);
          }));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(series => {
        this.seriesMensual = conAtendidos(series ?? []);
        this.configMensual = series ? this.armarGrafico() : null;
        this.cargandoMensual = false;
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
      .subscribe(v => {
        this.vendedores = vendedoresUnicos(v);
        // Si el gráfico llegó antes que el padrón, se rearma con los colores elegidos.
        if (this.configMensual) {
          this.configMensual = this.armarGrafico();
        }
      });
    this.rutasService.listarRutas()
      .pipe(catchError(() => of([] as RutaConduccion[])), takeUntilDestroyed(this.destroyRef))
      .subscribe(r => this.rutas = r);
    this.carga$.next();
    this.mensual$.next();
  }

  alCambiarFiltro(): void {
    this.carga$.next();
  }

  /** Rearma el gráfico con lo ya cargado (p. ej. al mostrar u ocultar la cartera). */
  alternarCartera(): void {
    this.mostrarCartera = !this.mostrarCartera;
    this.alCambiarCartera();
  }

  alCambiarCartera(): void {
    if (this.configMensual) {
      this.configMensual = this.armarGrafico();
    }
  }

  private armarGrafico(): ChartConfiguration<'bar'> {
    return graficoMensual(this.seriesMensual, s => this.colorSerie(s), this.mostrarCartera);
  }

  alCambiarMensual(): void {
    this.mensual$.next();
  }

  alEscribirCliente(texto: string): void {
    this.textoCliente = texto;
    this.cliente$.next(texto);
  }

  colorDe(v: VendedorDTO): string {
    return colorVendedor(this.vendedores, v.codigo, v.tipo);
  }

  /** Color de un vendedor del gráfico: el del padrón (por código, igual que en el mapa) o el automático. */
  colorSerie(s: SerieMensualVendedor): string {
    const v = this.vendedores.find(x => x.codigo.trim() === s.codigoVendedor.trim());
    return v ? this.colorDe(v) : colorVendedor(this.vendedores, s.codigoVendedor, s.tipoVendedor ?? '');
  }

  /** Vendedores de la leyenda (i): los del gráfico; sin datos, los del padrón. */
  get itemsLeyenda(): ItemLeyenda[] {
    if (this.seriesMensual.length) {
      return this.seriesMensual.map(s => ({ codigo: s.codigoVendedor, nombre: nombreSerie(s), color: this.colorSerie(s) }));
    }
    return this.vendedores.map(v => ({ codigo: v.codigo, nombre: `${v.codigo} · ${v.nombre}`, color: this.colorDe(v) }));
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

  /** Abre un diálogo con las ventas del mes del cliente. */
  verVentas(vendedor: VendedorMes, cliente: ClienteMes): void {
    const ref = this.modal.open(VentasClienteDialogComponent, { scrollable: true });
    const dialogo = ref.componentInstance as VentasClienteDialogComponent;
    dialogo.cliente = cliente;
    dialogo.vendedor = etiquetaVendedor(vendedor);
    dialogo.mes = this.reporte?.mes ?? this.mes;
  }

  /** Aparece y desaparece con la pestaña y con los datos; al aparecer se ajusta al alto disponible. */
  @ViewChild('contenedorGrafico')
  set contenedor(el: ElementRef<HTMLElement> | undefined) {
    this.contenedorGrafico = el;
    if (el) {
      // Fuera del ciclo de detección actual, para no cambiar un binding ya evaluado.
      setTimeout(() => this.ajustarAltoGrafico());
    }
  }

  ajustarAltoGrafico(): void {
    const el = this.contenedorGrafico?.nativeElement;
    if (!el) {
      return;
    }
    const disponible = window.innerHeight - el.getBoundingClientRect().top - MARGEN_INFERIOR_GRAFICO;
    this.altoGrafico = Math.max(ALTO_MINIMO_GRAFICO, Math.floor(disponible));
  }

  @HostListener('window:resize')
  alCambiarTamano(): void {
    this.scrollBarHorizontal = window.innerWidth < 1200;
    this.ajustarAltoGrafico();
  }
}

/** Mes actual en hora local, 'yyyy-MM'. */
function mesActual(): string {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
}

function mesIso(fecha: Date): string {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
}

/** [desde, hasta] en 'yyyy-MM': termina en el mes actual (hora local) y abarca `meses` meses. */
function rangoMeses(meses: number): [string, string] {
  const hoy = new Date();
  return [mesIso(new Date(hoy.getFullYear(), hoy.getMonth() - (meses - 1), 1)), mesIso(hoy)];
}
