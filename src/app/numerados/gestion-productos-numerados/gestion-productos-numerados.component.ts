import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { NgbActiveModal, NgbTypeahead, NgbTypeaheadSelectItemEvent } from '@ng-bootstrap/ng-bootstrap';
import { NgxDatatableModule } from '@swimlane/ngx-datatable';
import { Observable, OperatorFunction, debounceTime, distinctUntilChanged, map } from 'rxjs';
import Swal from 'sweetalert2';
import { Producto, ProductoElegibleNumerado, QuitarNumeradoPreview } from 'app/ventas/models/model';
import { VentasService } from 'app/ventas/ventas.service';

@Component({
  selector: 'app-gestion-productos-numerados',
  imports: [ReactiveFormsModule, NgbTypeahead, NgxDatatableModule],
  templateUrl: './gestion-productos-numerados.component.html',
  styleUrl: './gestion-productos-numerados.component.scss'
})
export class GestionProductosNumeradosComponent implements OnInit {
  rows: ProductoElegibleNumerado[] = [];
  productosDisponibles: Producto[] = [];
  productoSeleccionado: Producto | null = null;
  buscadorControl = new FormControl<string | Producto | null>('');

  loading = false;
  agregando = false;
  /** Código del producto que se está quitando (evita doble envío). */
  quitando: string | null = null;
  error = '';
  reorderable = true;
  scrollBarHorizontal = window.innerWidth < 1200;

  constructor(public activeModal: NgbActiveModal, private ventasService: VentasService) {}

  ngOnInit(): void {
    this.cargarProductosElegibles();
    this.cargarProductosDisponibles();
    this.buscadorControl.valueChanges.subscribe(v => {
      if (v !== this.productoSeleccionado) {
        this.productoSeleccionado = null;
      }
    });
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
    this.ventasService.agregarProductoElegibleNumerado(articulo).subscribe({
      next: () => {
        this.agregando = false;
        this.productoSeleccionado = null;
        this.buscadorControl.setValue('');
        this.cargarProductosElegibles(false);
        this.cargarProductosDisponibles();
      },
      error: (err: HttpErrorResponse) => {
        this.agregando = false;
        this.error = err.status === 400 && err.error?.message
          ? err.error.message
          : 'No se pudo agregar el producto a la lista de numerados.';
      }
    });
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
        this.cargarProductosElegibles(false);
        this.cargarProductosDisponibles();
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

  private cargarProductosElegibles(mostrarCarga = true): void {
    if (mostrarCarga) {
      this.loading = true;
    }
    this.ventasService.obtainProductosElegiblesNumerado().subscribe({
      next: (rows) => {
        this.rows = rows;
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
        this.productosDisponibles = productos.filter(p => p.numbered !== true);
      },
      error: () => {
        this.error = 'No se pudo cargar el catálogo de productos.';
      }
    });
  }
}
