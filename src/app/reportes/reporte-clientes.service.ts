import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'environments/environment';
import { PuntoSemanal, ReporteClientesMes } from './models/reporte-clientes.models';

export interface FiltroMes {
  mes: string;
  vendedor?: string;
  ruta?: string;
  cliente?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ReporteClientesService {

  private http = inject(HttpClient);

  private readonly base = `${environment.apiUrl}/admin/reportes`;

  mes(f: FiltroMes): Observable<ReporteClientesMes> {
    let params = new HttpParams().set('mes', f.mes);
    params = this.conValor(params, 'vendedor', f.vendedor);
    params = this.conValor(params, 'ruta', f.ruta);
    params = this.conValor(params, 'cliente', f.cliente);
    return this.http.get<ReporteClientesMes>(`${this.base}/clientes-mes`, { params });
  }

  semanal(desde: string, hasta: string, vendedor?: string): Observable<PuntoSemanal[]> {
    let params = new HttpParams().set('desde', desde).set('hasta', hasta);
    params = this.conValor(params, 'vendedor', vendedor);
    return this.http.get<PuntoSemanal[]>(`${this.base}/clientes-semanal`, { params });
  }

  /** Agrega el parámetro solo si trae texto; los filtros vacíos no se envían. */
  private conValor(params: HttpParams, nombre: string, valor?: string): HttpParams {
    const limpio = valor?.trim();
    return limpio ? params.set(nombre, limpio) : params;
  }
}
