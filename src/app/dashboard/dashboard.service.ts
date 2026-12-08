import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'environments/environment';
import { DashboardMes } from './models/dashboard.models';

@Injectable({
  providedIn: 'root'
})
export class DashboardService {

  private http = inject(HttpClient);

  /** Indicadores del mes 'yyyy-MM'; vacío = mes en curso (lo decide el server). */
  mes(mes?: string): Observable<DashboardMes> {
    const params = mes?.trim() ? new HttpParams().set('mes', mes.trim()) : new HttpParams();
    return this.http.get<DashboardMes>(`${environment.apiUrl}/admin/dashboard/mes`, { params });
  }
}
