import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { environment } from 'environments/environment';

import { ClientesPosicionService } from './clientes-posicion.service';
import { ClientesPosicionesDTO } from './models/model';

describe('ClientesPosicionService', () => {
  let service: ClientesPosicionService;
  let httpMock: HttpTestingController;
  const respuesta: ClientesPosicionesDTO = { totalClientes: 0, posiciones: [] };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ClientesPosicionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('listar sin vendedor hace GET sin parámetros', () => {
    service.listar().subscribe(r => expect(r).toEqual(respuesta));
    const req = httpMock.expectOne(`${environment.apiUrl}/clientes/posiciones`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.has('codigoVendedor')).toBeFalse();
    req.flush(respuesta);
  });

  it('listar con vendedor envía codigoVendedor', () => {
    service.listar('007').subscribe(r => expect(r).toEqual(respuesta));
    const req = httpMock.expectOne(r => r.url === `${environment.apiUrl}/clientes/posiciones`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('codigoVendedor')).toBe('007');
    req.flush(respuesta);
  });
});
