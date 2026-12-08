import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'environments/environment';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  let service: DashboardService;
  let http: HttpTestingController;
  const url = `${environment.apiUrl}/admin/dashboard/mes`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DashboardService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('mes_enviaElMes', () => {
    service.mes('2026-11').subscribe();
    const req = http.expectOne(`${url}?mes=2026-11`);
    expect(req.request.method).toBe('GET');
    req.flush({});
  });

  it('mes_sinMes_noEnviaParametro', () => {
    service.mes('').subscribe();
    http.expectOne(url).flush({});
  });
});
