import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from 'environments/environment';
import {
  DiaAgenda, Feriado, HorarioEspecial, HorarioSemanal, HorarioVendedorFila, JornadaFila
} from './models/horarios.models';

@Injectable({
  providedIn: 'root'
})
export class HorariosService {

  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/admin/horarios`;

  obtenerBase(): Observable<HorarioSemanal> {
    return this.http.get<HorarioSemanal>(`${this.base}/base`);
  }

  guardarBase(h: HorarioSemanal): Observable<HorarioSemanal> {
    return this.http.put<HorarioSemanal>(`${this.base}/base`, h);
  }

  listarVendedores(): Observable<HorarioVendedorFila[]> {
    return this.http.get<HorarioVendedorFila[]>(`${this.base}/vendedores`);
  }

  obtenerVendedor(codigo: string, tipo: string): Observable<HorarioSemanal> {
    return this.http.get<HorarioSemanal>(this.rutaVendedor(codigo, tipo));
  }

  guardarVendedor(codigo: string, tipo: string, h: HorarioSemanal): Observable<HorarioSemanal> {
    return this.http.put<HorarioSemanal>(this.rutaVendedor(codigo, tipo), h);
  }

  volverABase(codigo: string, tipo: string): Observable<void> {
    return this.http.delete<void>(this.rutaVendedor(codigo, tipo));
  }

  agenda(codigo: string, tipo: string, desde: string, dias: number): Observable<DiaAgenda[]> {
    const params = new HttpParams().set('desde', desde).set('dias', dias);
    return this.http.get<DiaAgenda[]>(`${this.rutaVendedor(codigo, tipo)}/agenda`, { params });
  }

  listarFeriados(anio: number): Observable<Feriado[]> {
    const params = new HttpParams().set('anio', anio);
    return this.http.get<Feriado[]>(`${this.base}/feriados`, { params });
  }

  guardarFeriado(fecha: string, descripcion: string): Observable<Feriado> {
    return this.http.put<Feriado>(`${this.base}/feriados/${encodeURIComponent(fecha)}`, { descripcion });
  }

  quitarFeriado(fecha: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/feriados/${encodeURIComponent(fecha)}`);
  }

  importarFeriados(anio: number): Observable<number> {
    const params = new HttpParams().set('anio', anio);
    return this.http
      .post<{ agregados: number }>(`${this.base}/feriados/importar`, null, { params })
      .pipe(map(r => r.agregados));
  }

  listarEspeciales(desde: string, hasta: string, codigo?: string, tipo?: string): Observable<HorarioEspecial[]> {
    return this.http.get<HorarioEspecial[]>(`${this.base}/especiales`, {
      params: this.paramsRango(desde, hasta, codigo, tipo)
    });
  }

  guardarEspecial(e: HorarioEspecial): Observable<HorarioEspecial> {
    return this.http.put<HorarioEspecial>(this.rutaEspecial(e.codigo, e.tipo, e.fecha), e);
  }

  quitarEspecial(codigo: string, tipo: string, fecha: string): Observable<void> {
    return this.http.delete<void>(this.rutaEspecial(codigo, tipo, fecha));
  }

  listarJornadas(desde: string, hasta: string, codigo?: string, tipo?: string): Observable<JornadaFila[]> {
    return this.http.get<JornadaFila[]>(`${this.base}/jornadas`, {
      params: this.paramsRango(desde, hasta, codigo, tipo)
    });
  }

  private rutaVendedor(codigo: string, tipo: string): string {
    return `${this.base}/vendedores/${encodeURIComponent(codigo)}/${encodeURIComponent(tipo)}`;
  }

  private rutaEspecial(codigo: string, tipo: string, fecha: string): string {
    return `${this.base}/especiales/${encodeURIComponent(codigo)}/${encodeURIComponent(tipo)}/${encodeURIComponent(fecha)}`;
  }

  /** codigo y tipo solo se envían si vienen los dos. */
  private paramsRango(desde: string, hasta: string, codigo?: string, tipo?: string): HttpParams {
    let params = new HttpParams().set('desde', desde).set('hasta', hasta);
    if (codigo && tipo) {
      params = params.set('codigo', codigo).set('tipo', tipo);
    }
    return params;
  }
}
