import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'environments/environment';
import { TableroEquipo, TableroMeta } from './models/meta.models';

@Injectable({
  providedIn: 'root'
})
export class MetaService {

  private http = inject(HttpClient);

  /** Tablero del equipo del mes 'yyyy-MM'; sin mes, el mes en curso. */
  tableroEquipo(mes?: string): Observable<TableroEquipo> {
    return this.http.get<TableroEquipo>(`${environment.apiUrl}/admin/metas`, { params: conMes(mes) });
  }

  /** Tablero de un vendedor del mes 'yyyy-MM'; sin mes, el mes en curso. */
  tableroVendedor(codigo: string, tipo: string, mes?: string): Observable<TableroMeta> {
    return this.http.get<TableroMeta>(
      `${environment.apiUrl}/admin/metas/vendedor/${encodeURIComponent(codigo)}/${encodeURIComponent(tipo)}`,
      { params: conMes(mes) }
    );
  }
}

function conMes(mes?: string): HttpParams {
  return mes?.trim() ? new HttpParams().set('mes', mes.trim()) : new HttpParams();
}
