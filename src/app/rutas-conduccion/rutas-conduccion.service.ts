import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from 'environments/environment';

export interface RutaConduccion {
  codigo: string;
  descripcion: string;
  codigoConduccion: string | null;
  nombreConduccion: string | null;
  valorConduccion: number | null;
}

export interface Conduccion {
  codigo: string;
  descripcion: string;
  valor: number | null;
}

/** Asociación ruta ↔ conducción (flete) y conducción por defecto para rutas nuevas. Solo admin. */
@Injectable({ providedIn: 'root' })
export class RutasConduccionService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/admin/rutas-conduccion`;

  listarRutas(): Observable<RutaConduccion[]> {
    return this.http.get<RutaConduccion[]>(this.base);
  }

  listarConducciones(): Observable<Conduccion[]> {
    return this.http.get<Conduccion[]>(`${environment.apiUrl}/conduccion`);
  }

  /** Ventas de la ruta aún no facturadas: tomarán el flete nuevo si se cambia. */
  contarVentasPendientes(codigoRuta: string): Observable<number> {
    return this.http
      .get<{ cantidad: number }>(`${this.base}/${encodeURIComponent(codigoRuta)}/ventas-pendientes`)
      .pipe(map(r => r.cantidad));
  }

  /** `codigoConduccion` null deja la ruta sin conducción. */
  asignarConduccion(codigoRuta: string, codigoConduccion: string | null): Observable<RutaConduccion> {
    return this.http.put<RutaConduccion>(`${this.base}/${encodeURIComponent(codigoRuta)}`, { codigoConduccion });
  }

  obtenerPorDefecto(): Observable<string | null> {
    return this.http
      .get<{ codigoConduccion: string | null }>(`${this.base}/por-defecto`)
      .pipe(map(r => r.codigoConduccion));
  }

  definirPorDefecto(codigoConduccion: string | null): Observable<void> {
    return this.http.put<void>(`${this.base}/por-defecto`, { codigoConduccion });
  }
}
