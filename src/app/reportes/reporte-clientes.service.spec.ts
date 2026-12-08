import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'environments/environment';

import { ReporteClientesService } from './reporte-clientes.service';
import { SerieMensualVendedor, ReporteClientesMes } from './models/reporte-clientes.models';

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

  it('mensual_enviaDesdeYHasta', () => {
    const respuesta: SerieMensualVendedor[] = [
      { codigoVendedor: '010', tipoVendedor: '0', nombreVendedor: 'Juan', puntos: [{ mes: '2026-12', cartera: null, atendidos: 2 }] }
    ];
    let recibido: SerieMensualVendedor[] | undefined;
    service.mensual('2026-01', '2026-12').subscribe(r => (recibido = r));

    const req = httpMock.expectOne(`${base}/clientes-mensual?desde=2026-01&hasta=2026-12`);
    expect(req.request.method).toBe('GET');
    req.flush(respuesta);
    expect(recibido).toEqual(respuesta);
  });
});
