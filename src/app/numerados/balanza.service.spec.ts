import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'environments/environment';

import { BalanzaService } from './balanza.service';

describe('BalanzaService', () => {
  let service: BalanzaService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(BalanzaService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('consulta los pendientes de la balanza', () => {
    service.obtenerPendientes().subscribe();
    expect(httpMock.expectOne(`${environment.apiUrl}/balanza/balanza01/pendientes`).request.method).toBe('GET');
  });

  it('solicita una carga con la huella de lo que vio el usuario', () => {
    service.solicitarCarga('abc').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/balanza/balanza01/cargas`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ huella: 'abc' });
  });
});
