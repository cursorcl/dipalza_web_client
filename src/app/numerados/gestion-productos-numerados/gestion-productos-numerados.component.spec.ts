import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgbActiveModal, NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap';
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
    piezas: 3,
    fotoSha256: null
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

  const urlPendientes = `${environment.apiUrl}/balanza/balanza01/pendientes`;
  const alDia = { cambios: [], noCargables: [], ultimaCarga: null, conectada: true, ultimaConsulta: null };

  const refrescoListas = (filas: ProductoElegibleNumerado[] = []) => {
    httpMock.expectOne(base).flush(filas);
    httpMock.expectOne(urlPendientes).flush(alDia);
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
    httpMock.expectOne(urlPendientes).flush(alDia);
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

    refrescoListas([productoElegible]);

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

  describe('foto', () => {
    const jpeg = new Blob(['foto'], { type: 'image/jpeg' });
    const urlFoto = (articulo: string) => `${environment.apiUrl}/productos/${articulo}/foto`;
    const conFoto = (sha: string): ProductoElegibleNumerado => ({ ...productoElegible, fotoSha256: sha });
    const jamon = { articulo: 'ART002', descripcion: 'Jamón', numbered: false } as unknown as Producto;

    /** El diálogo de recorte se cierra con la foto, o se descarta si es null. */
    const dialogoDevuelve = (foto: Blob | null) =>
      spyOn(TestBed.inject(NgbModal), 'open').and.returnValue({
        componentInstance: {}, result: foto ? Promise.resolve(foto) : Promise.reject('cerrado')
      } as unknown as NgbModalRef);

    it('agregar sin foto no sube nada', () => {
      component.productoSeleccionado = jamon;
      component.agregarProducto();
      httpMock.expectOne(`${base}/ART002`).flush(null);
      refrescoListas();
    });

    it('agregar con foto la sube después de agregar el producto', async () => {
      dialogoDevuelve(jpeg);
      component.productoSeleccionado = jamon;
      await component.elegirFotoNueva();

      component.agregarProducto();
      httpMock.expectNone(urlFoto('ART002'));
      httpMock.expectOne(`${base}/ART002`).flush(null);
      const subida = httpMock.expectOne(urlFoto('ART002'));
      expect(subida.request.method).toBe('PUT');
      expect(subida.request.body).toBe(jpeg);
      subida.flush({ sha256: 'abc' });
      refrescoListas();

      expect(component.fotoNueva).toBeNull();
      expect(component.error).toBe('');
    });

    it('si falla la subida, el producto queda agregado y se avisa', async () => {
      dialogoDevuelve(jpeg);
      component.productoSeleccionado = jamon;
      await component.elegirFotoNueva();

      component.agregarProducto();
      httpMock.expectOne(`${base}/ART002`).flush(null);
      httpMock.expectOne(urlFoto('ART002')).flush('x', { status: 500, statusText: 'Error' });
      refrescoListas([{ ...productoElegible, codigoProducto: 'ART002' }]);

      expect(component.error).toBe('El producto se agregó, pero no se pudo guardar la foto.');
      expect(component.rows.map(r => r.codigoProducto)).toEqual(['ART002']);
      expect(component.agregando).toBeFalse();
    });

    it('elegir otro producto descarta la foto preparada para el anterior', async () => {
      dialogoDevuelve(jpeg);
      component.productoSeleccionado = jamon;
      await component.elegirFotoNueva();
      component.buscadorControl.setValue('otro');
      expect(component.fotoNueva).toBeNull();
    });

    it('cambiar la foto la sube y baja la miniatura solo una vez por versión', async () => {
      dialogoDevuelve(jpeg);
      await component.cambiarFoto(productoElegible);
      httpMock.expectOne(r => r.method === 'PUT' && r.url === urlFoto('ART001')).flush({ sha256: 'abc' });
      refrescoListas([conFoto('abc')]);
      httpMock.expectOne(r => r.method === 'GET' && r.url === urlFoto('ART001')).flush(jpeg);
      expect(component.miniaturas['ART001']).toMatch(/^blob:/);

      await component.cambiarFoto(productoElegible);
      httpMock.expectOne(r => r.method === 'PUT').flush({ sha256: 'abc' });
      refrescoListas([conFoto('abc')]);
      httpMock.expectNone(r => r.method === 'GET' && r.url === urlFoto('ART001'));
    });

    it('cerrar el recorte sin guardar no hace nada', async () => {
      dialogoDevuelve(null);
      await component.cambiarFoto(productoElegible);
      httpMock.expectNone(urlFoto('ART001'));
    });

    it('quitar la foto pide confirmación, la borra y libera la miniatura', async () => {
      component['actualizarMiniaturas']([conFoto('abc')]);
      httpMock.expectOne(urlFoto('ART001')).flush(jpeg);
      const liberar = spyOn(URL, 'revokeObjectURL').and.callThrough();
      spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as SweetAlertResult);

      await component.quitarFoto(conFoto('abc'));
      httpMock.expectOne(r => r.method === 'DELETE' && r.url === urlFoto('ART001')).flush(null);
      refrescoListas([productoElegible]);

      expect(component.miniaturas['ART001']).toBeUndefined();
      expect(liberar).toHaveBeenCalledTimes(1);
    });

    it('al cerrar libera las miniaturas', () => {
      component['actualizarMiniaturas']([conFoto('abc')]);
      httpMock.expectOne(urlFoto('ART001')).flush(jpeg);
      const liberar = spyOn(URL, 'revokeObjectURL').and.callThrough();
      fixture.destroy();
      expect(liberar).toHaveBeenCalledTimes(1);
    });
  });

  it('muestra los productos ordenados por código aunque lleguen desordenados', async () => {
    component.rows = ['740', '1234', '023', '45'].map(codigoProducto => ({ ...productoElegible, codigoProducto }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const codigos = Array.from(fixture.nativeElement.querySelectorAll('datatable-body-row') as NodeListOf<HTMLElement>)
      .map(r => r.querySelectorAll('datatable-body-cell')[1].textContent!.trim());
    expect(codigos).toEqual(['023', '45', '740', '1234']);
  });

  it('el buscador de productos para agregar sugiere por código', () => {
    const producto = (articulo: string) => ({ articulo, descripcion: 'QUESO', numbered: false }) as unknown as Producto;
    component.ngOnInit();
    httpMock.expectOne(base).flush([]);
    httpMock.expectOne(`${environment.apiUrl}/productos`).flush(['740', '1234', '023'].map(producto));

    expect(component.productosDisponibles.map(p => p.articulo)).toEqual(['023', '740', '1234']);
  });
});
