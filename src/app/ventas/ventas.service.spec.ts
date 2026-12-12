import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { environment } from 'environments/environment';
import { VentasService } from './ventas.service';
import { FacturacionResponse, LoteFacturacionDetalle, PageResponse, LoteFacturacionResumen, QuitarNumeradoPreview } from './models/model';

describe('VentasService -- lotes de facturación', () => {
  let service: VentasService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [VentasService]
    });
    service = TestBed.inject(VentasService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('facture() envía los ventaIds seleccionados y retorna FacturacionResponse con loteId', () => {
    const respuestaEsperada: FacturacionResponse = { resultados: [], loteId: 7, porVendedor: [] };

    service.facture([1, 2]).subscribe(respuesta => {
      expect(respuesta.loteId).toBe(7);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/facturacion`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ ventaIds: [1, 2] });
    req.flush(respuestaEsperada);
  });

  it('obtenerLotesFacturacion() pide la página correcta', () => {
    const paginaEsperada: PageResponse<LoteFacturacionResumen> = {
      content: [], totalElements: 0, totalPages: 0, number: 0, size: 20
    };

    service.obtenerLotesFacturacion(0, 20).subscribe(pagina => {
      expect(pagina).toEqual(paginaEsperada);
    });

    const req = httpMock.expectOne(r => r.url === `${environment.apiUrl}/facturacion/lotes`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('0');
    expect(req.request.params.get('size')).toBe('20');
    req.flush(paginaEsperada);
  });

  it('obtenerLoteFacturacionDetalle() pide el lote por id', () => {
    const detalleEsperado: LoteFacturacionDetalle = {
      id: 7, iniciadoEn: '2026-08-30T10:00:00', finalizadoEn: '2026-08-30T10:05:00',
      auditoriaIncompleta: false, ventas: [], stock: []
    };

    service.obtenerLoteFacturacionDetalle(7).subscribe(detalle => {
      expect(detalle).toEqual(detalleEsperado);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/facturacion/lotes/7`);
    expect(req.request.method).toBe('GET');
    req.flush(detalleEsperado);
  });
});

describe('VentasService -- quitar producto numerado', () => {
  let service: VentasService;
  let httpMock: HttpTestingController;
  const base = `${environment.apiUrl}/numerados/productos-elegibles`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [VentasService]
    });
    service = TestBed.inject(VentasService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('previewQuitarProductoNumerado() pide la vista previa del artículo', () => {
    const preview: QuitarNumeradoPreview = {
      codigoProducto: 'ART001', nombreProducto: 'Queso', piezas: 2, pesoTotal: 5.75, stockActual: 50,
      ventasPendientes: []
    };

    service.previewQuitarProductoNumerado('ART001').subscribe(r => expect(r).toEqual(preview));

    const req = httpMock.expectOne(`${base}/ART001/quitar-preview`);
    expect(req.request.method).toBe('GET');
    req.flush(preview);
  });

  it('quitarProductoElegibleNumerado() envía descontarStock en la query', () => {
    service.quitarProductoElegibleNumerado('ART001', true).subscribe();

    const req = httpMock.expectOne(r => r.url === `${base}/ART001`);
    expect(req.request.method).toBe('DELETE');
    expect(req.request.params.get('descontarStock')).toBe('true');
    req.flush(null);
  });

  it('quitarProductoElegibleNumerado() con descontarStock=false lo envía explícito', () => {
    service.quitarProductoElegibleNumerado('ART001', false).subscribe();

    const req = httpMock.expectOne(r => r.url === `${base}/ART001`);
    expect(req.request.params.get('descontarStock')).toBe('false');
    req.flush(null);
  });
});

describe('VentasService -- foto de producto', () => {
  let service: VentasService;
  let httpMock: HttpTestingController;
  const url = `${environment.apiUrl}/productos/023/foto`;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule], providers: [VentasService] });
    service = TestBed.inject(VentasService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('sube la foto como image/jpeg', () => {
    const foto = new Blob(['x'], { type: 'image/jpeg' });
    service.guardarFotoProducto('023', foto).subscribe(r => expect(r.sha256).toBe('abc'));
    const req = httpMock.expectOne(url);
    expect(req.request.method).toBe('PUT');
    expect(req.request.headers.get('Content-Type')).toBe('image/jpeg');
    expect(req.request.body).toBe(foto);
    req.flush({ sha256: 'abc' });
  });

  it('obtiene la foto como Blob y la borra', () => {
    service.obtainFotoProducto('023').subscribe();
    const get = httpMock.expectOne(url);
    expect(get.request.responseType).toBe('blob');
    get.flush(new Blob());
    service.borrarFotoProducto('023').subscribe();
    expect(httpMock.expectOne(url).request.method).toBe('DELETE');
  });
});
