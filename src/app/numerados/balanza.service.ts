import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'environments/environment';
import { Observable } from 'rxjs';
import { PendientesBalanza, UltimaCarga } from 'app/ventas/models/model';

/** Única balanza instalada; el servidor ya admite varias. */
const BALANZA_ID = 'balanza01';

@Injectable({ providedIn: 'root' })
export class BalanzaService {
  private url = `${environment.apiUrl}/balanza/${BALANZA_ID}`;

  constructor(private httpClient: HttpClient) {}

  obtenerPendientes(): Observable<PendientesBalanza> {
    return this.httpClient.get<PendientesBalanza>(`${this.url}/pendientes`);
  }

  /**
   * Pide a la balanza que cargue los productos. Reinicia su programa de venta: solo con confirmación del usuario.
   * huella es la de los pendientes que confirmó; si la lista cambió, el servidor responde 409.
   */
  solicitarCarga(huella: string): Observable<UltimaCarga> {
    return this.httpClient.post<UltimaCarga>(`${this.url}/cargas`, { huella });
  }
}
