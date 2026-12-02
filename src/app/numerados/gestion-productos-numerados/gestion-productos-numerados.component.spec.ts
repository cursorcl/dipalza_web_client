import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { environment } from 'environments/environment';
import Swal, { SweetAlertOptions, SweetAlertResult } from 'sweetalert2';

import { GestionProductosNumeradosComponent } from './gestion-productos-numerados.component';
import { Producto, ProductoElegibleNumerado, QuitarNumeradoPreview } from 'app/ventas/models/model';

describe('GestionProductosNumeradosComponent', () => {
  let component: GestionProductosNumeradosComponent;
  let fixture: ComponentFixture<GestionProductosNumeradosComponent>;
  let httpMock: HttpTestingController;

  const productoElegible: ProductoElegibleNumerado = {
    codigoProducto: 'ART001',
    nombreProducto: 'Queso',
    stock: 50,
    piezas: 3
  };

  const base = `${environment.apiUrl}/numerados/productos-elegibles`;

  const preview = (cambios: Partial<QuitarNumeradoPreview> = {}): QuitarNumeradoPreview => ({
    codigoProducto: 'ART001', nombreProducto: 'Queso', piezas: 2, pesoTotal: 5.75, stockActual: 50,
    ventasPendientes: [], ...cambios
  });

  /** Responde la vista previa y deja correr la promesa de Swal. */
  const responderPreview = (p: QuitarNumeradoPreview) => {
    httpMock.expectOne(`${base}/ART001/quitar-preview`).flush(p);
    return fixture.whenStable();
  };

  const refrescoListas = () => {
    httpMock.expectOne(base).flush([]);
    httpMock.expectOne(`${environment.apiUrl}/productos`).flush([]);
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GestionProductosNumeradosComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), NgbActiveModal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GestionProductosNumeradosComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/numerados/productos-elegibles`).flush([productoElegible]);
    httpMock.expectOne(`${environment.apiUrl}/productos`).flush([]);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('carga los productos elegibles al iniciar', () => {
    expect(component.rows).toEqual([productoElegible]);
  });

  it('agrega el producto seleccionado y refresca ambas listas', () => {
    const producto: Producto = { articulo: 'ART002', descripcion: 'Jamón', numbered: false } as unknown as Producto;
    component.productoSeleccionado = producto;

    component.agregarProducto();

    const req = httpMock.expectOne(`${environment.apiUrl}/numerados/productos-elegibles/ART002`);
    expect(req.request.method).toBe('PUT');
    req.flush(null);

    httpMock.expectOne(`${environment.apiUrl}/numerados/productos-elegibles`).flush([productoElegible]);
    httpMock.expectOne(`${environment.apiUrl}/productos`).flush([]);

    expect(component.productoSeleccionado).toBeNull();
  });

  it('muestra un mensaje genérico si falla el PUT sin body de error', () => {
    const producto: Producto = { articulo: 'ART003', descripcion: 'Salame' } as unknown as Producto;
    component.productoSeleccionado = producto;

    component.agregarProducto();

    const req = httpMock.expectOne(`${environment.apiUrl}/numerados/productos-elegibles/ART003`);
    req.flush('error', { status: 500, statusText: 'Server Error' });

    expect(component.error).toBe('No se pudo agregar el producto a la lista de numerados.');
  });

  it('con ventas pendientes avisa con el vendedor y no quita', async () => {
    const fire = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as SweetAlertResult);

    component.quitarProducto(productoElegible);
    await responderPreview(preview({ ventasPendientes: [
      { idVenta: 10, fecha: '2026-12-01', estado: 'FINISHED', codigoVendedor: 'V01', nombreVendedor: 'Juan <b>' }
    ] }));

    const opciones = fire.calls.mostRecent().args[0] as SweetAlertOptions;
    expect(opciones.title).toBe('No se puede quitar');
    expect(opciones.html).toContain('Juan &lt;b&gt;');
    expect(opciones.html).toContain('V01');
    expect(opciones.html).toContain('10');
    expect(opciones.html).toContain('Terminada');
    httpMock.expectNone(r => r.method === 'DELETE');
    expect(component.quitando).toBeNull();
  });

  it('sin piezas confirma y quita sin descontar stock', async () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as SweetAlertResult);

    component.quitarProducto(productoElegible);
    await responderPreview(preview({ piezas: 0, pesoTotal: 0 }));

    const req = httpMock.expectOne(r => r.method === 'DELETE' && r.url === `${base}/ART001`);
    expect(req.request.params.get('descontarStock')).toBe('false');
    req.flush(null);
    refrescoListas();
    expect(component.quitando).toBeNull();
  });

  it('con piezas y "Quitar y descontar" quita descontando el stock', async () => {
    const fire = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as SweetAlertResult);

    component.quitarProducto(productoElegible);
    await responderPreview(preview());

    const opciones = fire.calls.mostRecent().args[0] as SweetAlertOptions;
    expect(opciones.showDenyButton).toBeTrue();
    expect(opciones.html).toContain('2 pieza(s)');
    expect(opciones.html).toContain('5,75 kg');
    const req = httpMock.expectOne(r => r.method === 'DELETE' && r.url === `${base}/ART001`);
    expect(req.request.params.get('descontarStock')).toBe('true');
    req.flush(null);
    refrescoListas();
  });

  it('con piezas y "Quitar sin cambiar el stock" quita sin descontar', async () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: false, isDenied: true } as SweetAlertResult);

    component.quitarProducto(productoElegible);
    await responderPreview(preview());

    const req = httpMock.expectOne(r => r.method === 'DELETE' && r.url === `${base}/ART001`);
    expect(req.request.params.get('descontarStock')).toBe('false');
    req.flush(null);
    refrescoListas();
  });

  it('con piezas y Cancelar no quita', async () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: false, isDenied: false, isDismissed: true } as SweetAlertResult);

    component.quitarProducto(productoElegible);
    await responderPreview(preview());

    httpMock.expectNone(r => r.method === 'DELETE');
    expect(component.quitando).toBeNull();
  });

  it('ignora un segundo clic mientras se está quitando', () => {
    component.quitarProducto(productoElegible);
    component.quitarProducto(productoElegible);

    httpMock.expectOne(`${base}/ART001/quitar-preview`);
  });

  it('si falla la vista previa muestra el error y rehabilita el botón', () => {
    component.quitarProducto(productoElegible);

    httpMock.expectOne(`${base}/ART001/quitar-preview`).flush('x', { status: 500, statusText: 'Server Error' });

    expect(component.error).toBe('No se pudo consultar el producto.');
    expect(component.quitando).toBeNull();
  });

  it('si falla el borrado muestra el mensaje del servidor', async () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as SweetAlertResult);

    component.quitarProducto(productoElegible);
    await responderPreview(preview());

    httpMock.expectOne(r => r.method === 'DELETE')
      .flush({ message: 'No se puede quitar: hay 1 venta(s) pendiente(s) de facturar con este producto' },
        { status: 400, statusText: 'Bad Request' });

    expect(component.error).toBe('No se puede quitar: hay 1 venta(s) pendiente(s) de facturar con este producto');
    expect(component.quitando).toBeNull();
  });
});
