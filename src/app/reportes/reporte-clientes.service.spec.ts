import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'environments/environment';

import { ReporteClientesService } from './reporte-clientes.service';
import { PuntoSemanal, ReporteClientesMes } from './models/reporte-clientes.models';

describe('ReporteClientesService', () => {
  let service: ReporteClientesService;
  let httpMock: HttpTestingController;

  const base = `${environment.apiUrl}/admin/reportes`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(ReporteClientesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('mes_enviaMesYVendedorSinParametrosVacios', () => {
    const respuesta: ReporteClientesMes = {
      mes: '2026-12', cantidadClientes: 0, cantidadVentas: 0, total: 0, vendedores: []
    };
    let recibido: ReporteClientesMes | undefined;
    service.mes({ mes: '2026-12', vendedor: '03' }).subscribe(r => (recibido = r));

    const req = httpMock.expectOne(`${base}/clientes-mes?mes=2026-12&vendedor=03`);
    expect(req.request.method).toBe('GET');
    req.flush(respuesta);
    expect(recibido).toEqual(respuesta);
  });

  it('mes_omiteFiltrosVaciosOEnBlanco', () => {
    service.mes({ mes: '2026-12', vendedor: '', ruta: '  ', cliente: undefined }).subscribe();
    const req = httpMock.expectOne(`${base}/clientes-mes?mes=2026-12`);
    expect(req.request.method).toBe('GET');
    req.flush({ mes: '2026-12', cantidadClientes: 0, cantidadVentas: 0, total: 0, vendedores: [] });
  });

  it('mes_enviaTodosLosFiltros', () => {
    service.mes({ mes: '2026-12', vendedor: '03', ruta: '5', cliente: 'perez & hijos' }).subscribe();
    const req = httpMock.expectOne(r => r.url === `${base}/clientes-mes`);
    expect(req.request.params.get('mes')).toBe('2026-12');
    expect(req.request.params.get('vendedor')).toBe('03');
    expect(req.request.params.get('ruta')).toBe('5');
    expect(req.request.params.get('cliente')).toBe('perez & hijos');
    req.flush({ mes: '2026-12', cantidadClientes: 0, cantidadVentas: 0, total: 0, vendedores: [] });
  });

  it('semanal_enviaDesdeYHastaSinVendedor', () => {
    const respuesta: PuntoSemanal[] = [{ semana: '2026-09-14', cartera: null, atendidos: 2 }];
    let recibido: PuntoSemanal[] | undefined;
    service.semanal('2026-09-14', '2026-12-07').subscribe(r => (recibido = r));

    const req = httpMock.expectOne(`${base}/clientes-semanal?desde=2026-09-14&hasta=2026-12-07`);
    expect(req.request.method).toBe('GET');
    req.flush(respuesta);
    expect(recibido).toEqual(respuesta);
  });

  it('semanal_enviaVendedorCuandoSeIndica', () => {
    service.semanal('2026-09-14', '2026-12-07', '03').subscribe();
    const req = httpMock.expectOne(`${base}/clientes-semanal?desde=2026-09-14&hasta=2026-12-07&vendedor=03`);
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });
});
