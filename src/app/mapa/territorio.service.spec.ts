import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { environment } from 'environments/environment';

import { TerritorioService, URL_COMUNAS } from './territorio.service';
import { TerritorioDTO } from './models/model';

describe('TerritorioService', () => {
  let service: TerritorioService;
  let httpMock: HttpTestingController;
  const respuesta: TerritorioDTO = { comunas: [], sinComuna: { clientes: 0, ciudades: [] } };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(TerritorioService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('obtener hace GET a /territorio', () => {
    service.obtener().subscribe(r => expect(r).toEqual(respuesta));
    const req = httpMock.expectOne(`${environment.apiUrl}/territorio`);
    expect(req.request.method).toBe('GET');
    req.flush(respuesta);
  });

  it('comunas pide el archivo una sola vez aunque se llame dos veces', () => {
    const geo = { type: 'FeatureCollection', features: [] };
    let recibidas = 0;
    service.comunas().subscribe(() => recibidas++);
    httpMock.expectOne(URL_COMUNAS).flush(geo);
    service.comunas().subscribe(() => recibidas++);
    httpMock.expectNone(URL_COMUNAS);
    expect(recibidas).toBe(2);
  });
});
