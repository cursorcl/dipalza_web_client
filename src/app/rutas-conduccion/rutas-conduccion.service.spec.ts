import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'environments/environment';

import { RutasConduccionService } from './rutas-conduccion.service';

describe('RutasConduccionService', () => {
  const base = `${environment.apiUrl}/admin/rutas-conduccion`;
  let service: RutasConduccionService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(RutasConduccionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('listarRutas hace GET a /admin/rutas-conduccion', () => {
    service.listarRutas().subscribe();
    const req = httpMock.expectOne(base);
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('listarConducciones hace GET a /conduccion', () => {
    service.listarConducciones().subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/conduccion`);
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('contarVentasPendientes devuelve la cantidad', () => {
    let cantidad = -1;
    service.contarVentasPendientes('R01').subscribe(n => (cantidad = n));
    const req = httpMock.expectOne(`${base}/R01/ventas-pendientes`);
    expect(req.request.method).toBe('GET');
    req.flush({ cantidad: 4 });
    expect(cantidad).toBe(4);
  });

  it('asignarConduccion con null envía codigoConduccion null', () => {
    service.asignarConduccion('R01', null).subscribe();
    const req = httpMock.expectOne(`${base}/R01`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ codigoConduccion: null });
    req.flush({});
  });

  it('obtenerPorDefecto devuelve el código', () => {
    let codigo: string | null | undefined;
    service.obtenerPorDefecto().subscribe(c => (codigo = c));
    const req = httpMock.expectOne(`${base}/por-defecto`);
    expect(req.request.method).toBe('GET');
    req.flush({ codigoConduccion: 'C1' });
    expect(codigo).toBe('C1');
  });

  it('definirPorDefecto hace PUT con el código', () => {
    service.definirPorDefecto('C1').subscribe();
    const req = httpMock.expectOne(`${base}/por-defecto`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ codigoConduccion: 'C1' });
    req.flush(null);
  });
});
