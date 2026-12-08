import { Component, DestroyRef, HostListener, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgbNavModule } from '@ng-bootstrap/ng-bootstrap';
import { DatatableComponent, NgxDatatableModule } from '@swimlane/ngx-datatable';
import { Subject, catchError, debounceTime, of, switchMap, tap } from 'rxjs';
import { VendedorService } from 'app/mapa/vendedor.service';
import { VendedorDTO } from 'app/mapa/models/model';
import { RutaConduccion, RutasConduccionService } from 'app/rutas-conduccion/rutas-conduccion.service';
import { formatearPesos } from 'app/metas/formato-metas';
import { ReporteClientesService } from '../reporte-clientes.service';
import { ClienteMes, ReporteClientesMes } from '../models/reporte-clientes.models';
import { GrupoVendedorMes, agruparPorVendedor, filasMes, formatearFecha } from '../agrupar-reporte';

const DEBOUNCE_CLIENTE_MS = 400;

@Component({
  selector: 'app-reporte-clientes',
  imports: [RouterLink, FormsModule, NgbNavModule, NgxDatatableModule],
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
  textoBusqueda = '';

  vendedores: VendedorDTO[] = [];
  rutas: RutaConduccion[] = [];

  reporte: ReporteClientesMes | null = null;
  grupos: GrupoVendedorMes[] = [];
  cargando = true;
  error: string | null = null;
  scrollBarHorizontal = window.innerWidth < 1200;

  readonly formatearPesos = formatearPesos;
  readonly formatearFecha = formatearFecha;
  /** Altura del detalle: encabezado más una línea por venta (ngx-datatable lo deja en 0 por defecto). */
  readonly alturaDetalle = (fila?: ClienteMes): number => 48 + (fila?.ventas.length ?? 0) * 33;

  private servicio = inject(ReporteClientesService);
  private vendedorService = inject(VendedorService);
  private rutasService = inject(RutasConduccionService);
  private destroyRef = inject(DestroyRef);

  private carga$ = new Subject<void>();
  private cliente$ = new Subject<string>();

  constructor() {
    // switchMap descarta la respuesta anterior si llega una carga nueva.
    this.carga$
      .pipe(
        tap(() => { this.cargando = true; this.error = null; }),
        switchMap(() => this.servicio.mes({
          mes: this.mes, vendedor: this.vendedor, ruta: this.ruta, cliente: this.cliente
        }).pipe(catchError(() => {
          this.error = 'No se pudo cargar el reporte.';
          return of(null);
        }))),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(r => {
        this.reporte = r;
        this.cargando = false;
        this.aplicarBusqueda();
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
      .subscribe(v => this.vendedores = v);
    this.rutasService.listarRutas()
      .pipe(catchError(() => of([] as RutaConduccion[])), takeUntilDestroyed(this.destroyRef))
      .subscribe(r => this.rutas = r);
    this.carga$.next();
  }

  alCambiarFiltro(): void {
    this.carga$.next();
  }

  alEscribirCliente(texto: string): void {
    this.textoCliente = texto;
    this.cliente$.next(texto);
  }

  /** Buscador local por razón social; no vuelve a consultar al servidor. */
  buscar(texto: string): void {
    this.textoBusqueda = texto;
    this.aplicarBusqueda();
  }

  alternarDetalle(tabla: DatatableComponent, fila: ClienteMes): void {
    tabla.rowDetail.toggleExpandRow(fila);
  }

  @HostListener('window:resize')
  alCambiarTamano(): void {
    this.scrollBarHorizontal = window.innerWidth < 1200;
  }

  private aplicarBusqueda(): void {
    if (!this.reporte) {
      this.grupos = [];
      return;
    }
    const q = this.textoBusqueda.trim().toLowerCase();
    const filas = filasMes(this.reporte).filter(f => !q || f.cliente.razon.toLowerCase().includes(q));
    this.grupos = agruparPorVendedor(this.reporte, filas);
  }
}

/** Mes actual en hora local, 'yyyy-MM'. */
function mesActual(): string {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
}
