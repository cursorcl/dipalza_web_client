import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'environments/environment';

import { HorariosService } from './horarios.service';
import { HorarioEspecial, HorarioSemanal } from './models/horarios.models';

describe('HorariosService', () => {
  let service: HorariosService;
  let httpMock: HttpTestingController;
  const base = `${environment.apiUrl}/admin/horarios`;

  const semanal: HorarioSemanal = {
    dias: [{ diaSemana: 1, trabaja: true, entrada: '09:00', salida: '18:24' }],
    minutosSemana: 504
  };
  const especial: HorarioEspecial = {
    codigo: '01', tipo: 'V', fecha: '2026-12-24', trabaja: true, entrada: '09:00', salida: '14:00', motivo: 'Nochebuena'
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(HorariosService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('obtenerBase_get', () => {
    service.obtenerBase().subscribe();
    const req = httpMock.expectOne(`${base}/base`);
    expect(req.request.method).toBe('GET');
    req.flush(semanal);
  });

  it('guardarBase_put', () => {
    service.guardarBase(semanal).subscribe();
    const req = httpMock.expectOne(`${base}/base`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(semanal);
    req.flush(semanal);
  });

  it('listarVendedores_get', () => {
    service.listarVendedores().subscribe();
    const req = httpMock.expectOne(`${base}/vendedores`);
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('obtenerVendedor_get', () => {
    service.obtenerVendedor('A/1', 'V').subscribe();
    const req = httpMock.expectOne(`${base}/vendedores/A%2F1/V`);
    expect(req.request.method).toBe('GET');
    req.flush(semanal);
  });

  it('guardarVendedor_put', () => {
    service.guardarVendedor('01', 'V', semanal).subscribe();
    const req = httpMock.expectOne(`${base}/vendedores/01/V`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(semanal);
    req.flush(semanal);
  });

  it('volverABase_delete', () => {
    service.volverABase('01', 'V').subscribe();
    const req = httpMock.expectOne(`${base}/vendedores/01/V`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('agenda_get', () => {
    service.agenda('01', 'V', '2026-12-01', 14).subscribe();
    const req = httpMock.expectOne(r => r.url === `${base}/vendedores/01/V/agenda`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('desde')).toBe('2026-12-01');
    expect(req.request.params.get('dias')).toBe('14');
    req.flush([]);
  });

  it('listarFeriados_get', () => {
    service.listarFeriados(2026).subscribe();
    const req = httpMock.expectOne(r => r.url === `${base}/feriados`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('anio')).toBe('2026');
    req.flush([]);
  });

  it('guardarFeriado_put', () => {
    service.guardarFeriado('2026-12-25', 'Navidad').subscribe();
    const req = httpMock.expectOne(`${base}/feriados/2026-12-25`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ descripcion: 'Navidad' });
    req.flush({ fecha: '2026-12-25', descripcion: 'Navidad', origen: 'MANUAL' });
  });

  it('quitarFeriado_delete', () => {
    service.quitarFeriado('2026-12-25').subscribe();
    const req = httpMock.expectOne(`${base}/feriados/2026-12-25`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('importarFeriados_mapeaAgregados', () => {
    let resultado: number | undefined;
    service.importarFeriados(2026).subscribe(n => (resultado = n));
    const req = httpMock.expectOne(r => r.url === `${base}/feriados/importar`);
    expect(req.request.method).toBe('POST');
    expect(req.request.params.get('anio')).toBe('2026');
    req.flush({ agregados: 12 });
    expect(resultado).toBe(12);
  });

  it('listarEspeciales_conVendedor', () => {
    service.listarEspeciales('2026-12-01', '2026-12-31', '01', 'V').subscribe();
    const req = httpMock.expectOne(r => r.url === `${base}/especiales`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('desde')).toBe('2026-12-01');
    expect(req.request.params.get('hasta')).toBe('2026-12-31');
    expect(req.request.params.get('codigo')).toBe('01');
    expect(req.request.params.get('tipo')).toBe('V');
    req.flush([]);
  });

  it('listarEspeciales_sinTipo_noEnviaCodigo', () => {
    service.listarEspeciales('2026-12-01', '2026-12-31', '01').subscribe();
    const req = httpMock.expectOne(r => r.url === `${base}/especiales`);
    expect(req.request.params.has('codigo')).toBeFalse();
    expect(req.request.params.has('tipo')).toBeFalse();
    req.flush([]);
  });

  it('guardarEspecial_put', () => {
    service.guardarEspecial(especial).subscribe();
    const req = httpMock.expectOne(`${base}/especiales/01/V/2026-12-24`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(especial);
    req.flush(especial);
  });

  it('quitarEspecial_delete', () => {
    service.quitarEspecial('01', 'V', '2026-12-24').subscribe();
    const req = httpMock.expectOne(`${base}/especiales/01/V/2026-12-24`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('listarJornadas_get', () => {
    service.listarJornadas('2026-12-01', '2026-12-02', '01', 'V').subscribe();
    const req = httpMock.expectOne(r => r.url === `${base}/jornadas`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('codigo')).toBe('01');
    expect(req.request.params.get('tipo')).toBe('V');
    req.flush([]);
  });

  it('listarJornadas_sinVendedor_noEnviaCodigoNiTipo', () => {
    service.listarJornadas('2026-12-01', '2026-12-02').subscribe();
    const req = httpMock.expectOne(r => r.url === `${base}/jornadas`);
    expect(req.request.params.has('codigo')).toBeFalse();
    expect(req.request.params.has('tipo')).toBeFalse();
    req.flush([]);
  });
});
