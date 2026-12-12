import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { NgbActiveModal, NgbModal, NgbTypeahead, NgbTypeaheadSelectItemEvent } from '@ng-bootstrap/ng-bootstrap';
import { NgxDatatableModule } from '@swimlane/ngx-datatable';
import { Observable, OperatorFunction, debounceTime, distinctUntilChanged, map } from 'rxjs';
import Swal from 'sweetalert2';
import { Producto, ProductoElegibleNumerado, QuitarNumeradoPreview } from 'app/ventas/models/model';
import { VentasService } from 'app/ventas/ventas.service';
import { CargaBalanzaComponent } from '../carga-balanza/carga-balanza.component';
import { FotoProductoComponent } from '../foto-producto/foto-producto.component';
import { ORDEN_POR_CODIGO, compararCodigos } from '../orden-codigo';

@Component({
  selector: 'app-gestion-productos-numerados',
  imports: [ReactiveFormsModule, NgbTypeahead, NgxDatatableModule, CargaBalanzaComponent],
  templateUrl: './gestion-productos-numerados.component.html',
  styleUrl: './gestion-productos-numerados.component.scss'
})
export class GestionProductosNumeradosComponent implements OnInit, OnDestroy {
  @ViewChild(CargaBalanzaComponent) cargaBalanza?: CargaBalanzaComponent;

  rows: ProductoElegibleNumerado[] = [];
  productosDisponibles: Producto[] = [];
  productoSeleccionado: Producto | null = null;
  buscadorControl = new FormControl<string | Producto | null>('');

  loading = false;
  agregando = false;
  /** Código del producto que se está quitando (evita doble envío). */
  quitando: string | null = null;
  /** Código del producto cuya foto se está guardando o borrando. */
  guardandoFoto: string | null = null;
  error = '';

  /** Foto preparada para el producto que se va a agregar. */
  fotoNueva: Blob | null = null;
  fotoNuevaUrl: string | null = null;
  /** URL local de la miniatura de cada producto con foto. */
  miniaturas: Record<string, string> = {};
  private shaMiniatura: Record<string, string> = {};
  private cerrado = false;

  readonly ordenInicial = ORDEN_POR_CODIGO;
  readonly compararCodigos = compararCodigos;
  reorderable = true;
  scrollBarHorizontal = window.innerWidth < 1200;

  constructor(public activeModal: NgbActiveModal, private ventasService: VentasService,
    private modalService: NgbModal) {}

  ngOnInit(): void {
    this.cargarProductosElegibles();
    this.cargarProductosDisponibles();
    this.buscadorControl.valueChanges.subscribe(v => {
      if (v !== this.productoSeleccionado) {
        this.productoSeleccionado = null;
        this.descartarFotoNueva();
      }
    });
  }

  ngOnDestroy(): void {
    this.cerrado = true;
    this.descartarFotoNueva();
    Object.values(this.miniaturas).forEach(url => URL.revokeObjectURL(url));
  }

  buscarProducto: OperatorFunction<string, readonly Producto[]> = (text$: Observable<string>) =>
    text$.pipe(
      debounceTime(200),
      distinctUntilChanged(),
      map(term => {
        const t = term.toLowerCase().trim();
        if (t.length < 2) {
          return [];
        }
        return this.productosDisponibles
          .filter(p => p.articulo.toLowerCase().includes(t) || p.descripcion.toLowerCase().includes(t))
          .slice(0, 10);
      })
    );

  formatearProducto = (p: Producto): string => p ? `${p.articulo} - ${p.descripcion}` : '';

  seleccionarProducto(event: NgbTypeaheadSelectItemEvent<Producto>): void {
    this.productoSeleccionado = event.item;
  }

  agregarProducto(): void {
    if (!this.productoSeleccionado) {
      return;
    }
    this.error = '';
    this.agregando = true;
    const articulo = this.productoSeleccionado.articulo;
    const foto = this.fotoNueva;
    this.ventasService.agregarProductoElegibleNumerado(articulo).subscribe({
      next: () => {
        if (!foto) {
          this.terminarAgregar();
          return;
        }
        this.ventasService.guardarFotoProducto(articulo, foto).subscribe({
          next: () => this.terminarAgregar(),
          error: () => {
            this.terminarAgregar();
            this.error = 'El producto se agregó, pero no se pudo guardar la foto.';
          }
        });
      },
      error: (err: HttpErrorResponse) => {
        this.agregando = false;
        this.error = err.status === 400 && err.error?.message
          ? err.error.message
          : 'No se pudo agregar el producto a la lista de numerados.';
      }
    });
  }

  private terminarAgregar(): void {
    this.agregando = false;
    this.productoSeleccionado = null;
    this.buscadorControl.setValue('');
    this.refrescar();
  }

  async elegirFotoNueva(): Promise<void> {
    const foto = await this.pedirFoto(this.productoSeleccionado?.descripcion ?? '');
    if (foto) {
      this.descartarFotoNueva();
      this.fotoNueva = foto;
      this.fotoNuevaUrl = URL.createObjectURL(foto);
    }
  }

  descartarFotoNueva(): void {
    if (this.fotoNuevaUrl) {
      URL.revokeObjectURL(this.fotoNuevaUrl);
    }
    this.fotoNueva = null;
    this.fotoNuevaUrl = null;
  }

  async cambiarFoto(row: ProductoElegibleNumerado): Promise<void> {
    const foto = await this.pedirFoto(row.nombreProducto);
    if (foto) {
      this.guardarCambioFoto(row, this.ventasService.guardarFotoProducto(row.codigoProducto, foto),
        'No se pudo guardar la foto.');
    }
  }

  async quitarFoto(row: ProductoElegibleNumerado): Promise<void> {
    const r = await Swal.fire({
      title: 'Quitar foto',
      text: `¿Quitar la foto de ${row.nombreProducto}? En la balanza se verá solo su código.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí',
      cancelButtonText: 'No',
      confirmButtonColor: '#d33'
    });
    if (r.isConfirmed) {
      this.guardarCambioFoto(row, this.ventasService.borrarFotoProducto(row.codigoProducto), 'No se pudo quitar la foto.');
    }
  }

  private guardarCambioFoto(row: ProductoElegibleNumerado, cambio: Observable<unknown>, mensajeError: string): void {
    this.error = '';
    this.guardandoFoto = row.codigoProducto;
    cambio.subscribe({
      next: () => {
        this.guardandoFoto = null;
        this.refrescar();
      },
      error: () => {
        this.guardandoFoto = null;
        this.error = mensajeError;
      }
    });
  }

  /** Abre el recorte; null si se cierra sin elegir. */
  private async pedirFoto(nombreProducto: string): Promise<Blob | null> {
    const dialogo = this.modalService.open(FotoProductoComponent, { scrollable: true });
    dialogo.componentInstance.nombreProducto = nombreProducto;
    try {
      return await dialogo.result;
    } catch {
      return null;
    }
  }

  quitarProducto(row: ProductoElegibleNumerado): void {
    if (this.quitando) {
      return;
    }
    this.error = '';
    this.quitando = row.codigoProducto;
    this.ventasService.previewQuitarProductoNumerado(row.codigoProducto).subscribe({
      next: (preview) => this.confirmarQuitar(preview),
      error: (err: HttpErrorResponse) => {
        this.quitando = null;
        this.error = err.status === 400 && err.error?.message ? err.error.message : 'No se pudo consultar el producto.';
      }
    });
  }

  private confirmarQuitar(preview: QuitarNumeradoPreview): void {
    if (preview.ventasPendientes.length > 0) {
      Swal.fire({
        icon: 'info',
        title: 'No se puede quitar',
        html: this.htmlVentasPendientes(preview),
        confirmButtonText: 'Entendido'
      }).finally(() => this.quitando = null);
      return;
    }
    if (preview.piezas === 0) {
      Swal.fire({
        title: 'Quitar producto numerado',
        text: `¿Quitar ${preview.nombreProducto} (${preview.codigoProducto}) de la lista de productos numerados?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí',
        cancelButtonText: 'No',
        confirmButtonColor: '#d33'
      }).then(r => r.isConfirmed ? this.ejecutarQuitar(preview.codigoProducto, false) : this.quitando = null);
      return;
    }
    const peso = this.kg(preview.pesoTotal);
    Swal.fire({
      title: 'Quitar producto numerado',
      html: `<p>${this.escapar(preview.nombreProducto)} (${this.escapar(preview.codigoProducto)}) tiene `
        + `<b>${preview.piezas} pieza(s) disponible(s)</b> que suman <b>${peso} kg</b>. `
        + `Stock actual: ${this.kg(preview.stockActual)} kg.</p>`
        + '<p>Al quitarlo, esas piezas quedan dadas de baja.</p>',
      icon: 'warning',
      showDenyButton: true,
      showCancelButton: true,
      confirmButtonText: `Quitar y descontar ${peso} kg del stock`,
      denyButtonText: 'Quitar sin cambiar el stock',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d33'
    }).then(r => {
      if (r.isConfirmed) {
        this.ejecutarQuitar(preview.codigoProducto, true);
      } else if (r.isDenied) {
        this.ejecutarQuitar(preview.codigoProducto, false);
      } else {
        this.quitando = null;
      }
    });
  }

  private ejecutarQuitar(articulo: string, descontarStock: boolean): void {
    this.ventasService.quitarProductoElegibleNumerado(articulo, descontarStock).subscribe({
      next: () => {
        this.quitando = null;
        this.refrescar();
      },
      error: (err: HttpErrorResponse) => {
        this.quitando = null;
        this.error = err.status === 400 && err.error?.message
          ? err.error.message
          : 'No se pudo quitar el producto de la lista de numerados.';
      }
    });
  }

  private htmlVentasPendientes(preview: QuitarNumeradoPreview): string {
    const items = preview.ventasPendientes.map(v =>
      `<li>${this.escapar(v.nombreVendedor)} (${this.escapar(v.codigoVendedor)}) — Venta n° ${v.idVenta} — `
      + `${this.fecha(v.fecha)} — ${v.estado === 'OPENED' ? 'Abierta' : 'Terminada'}</li>`).join('');
    return `<p>Hay ${preview.ventasPendientes.length} venta(s) pendiente(s) de facturar con `
      + `${this.escapar(preview.nombreProducto)}. Deben facturarse antes de quitarlo.</p>`
      + `<ul class="text-start">${items}</ul>`;
  }

  private kg(valor: number): string {
    return (valor ?? 0).toLocaleString('es-CL', { maximumFractionDigits: 3 });
  }

  /** "2026-12-01" → "01-12-2026" sin pasar por Date (evita corrimiento por zona horaria). */
  private fecha(iso: string): string {
    const [a, m, d] = (iso ?? '').split('-');
    return d && m && a ? `${d}-${m}-${a}` : (iso ?? '');
  }

  private escapar(texto: string | null | undefined): string {
    return (texto ?? '').replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
  }

  private refrescar(): void {
    this.cargarProductosElegibles(false);
    this.cargarProductosDisponibles();
    this.cargaBalanza?.refrescar();
  }

  /** Baja solo las fotos nuevas o cambiadas. Van con HttpClient porque la ruta exige el token de la sesión. */
  private actualizarMiniaturas(rows: ProductoElegibleNumerado[]): void {
    for (const { codigoProducto: codigo, fotoSha256: sha } of rows) {
      if ((sha ?? undefined) === this.shaMiniatura[codigo]) {
        continue;
      }
      if (this.miniaturas[codigo]) {
        URL.revokeObjectURL(this.miniaturas[codigo]);
      }
      delete this.miniaturas[codigo];
      delete this.shaMiniatura[codigo];
      if (!sha) {
        continue;
      }
      this.shaMiniatura[codigo] = sha;
      this.ventasService.obtainFotoProducto(codigo).subscribe({
        next: (foto) => {
          if (!this.cerrado && this.shaMiniatura[codigo] === sha) {
            this.miniaturas[codigo] = URL.createObjectURL(foto);
          }
        },
        // Sin miniatura no se pierde nada; se vuelve a pedir en el próximo refresco.
        error: () => delete this.shaMiniatura[codigo]
      });
    }
  }

  private cargarProductosElegibles(mostrarCarga = true): void {
    if (mostrarCarga) {
      this.loading = true;
    }
    this.ventasService.obtainProductosElegiblesNumerado().subscribe({
      next: (rows) => {
        this.rows = rows;
        this.actualizarMiniaturas(rows);
        this.loading = false;
      },
      error: () => {
        this.error = 'No se pudo cargar la lista de productos numerados.';
        this.loading = false;
      }
    });
  }

  private cargarProductosDisponibles(): void {
    this.ventasService.obtainProductos().subscribe({
      next: (productos) => {
        this.productosDisponibles = productos.filter(p => p.numbered !== true)
          .sort((a, b) => compararCodigos(a.articulo, b.articulo));
      },
      error: () => {
        this.error = 'No se pudo cargar el catálogo de productos.';
      }
    });
  }
}
