import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'environments/environment';
import { Observable } from 'rxjs';
import { ClientesPosicionesDTO } from './models/model';

@Injectable({
  providedIn: 'root'
})
export class ClientesPosicionService {
  private url = `${environment.apiUrl}/clientes/posiciones`;
  private httpClient = inject(HttpClient);

  /** Clientes con ubicación registrada; con `codigoVendedor` filtra por el código del vendedor del cliente. */
  listar(codigoVendedor?: string): Observable<ClientesPosicionesDTO> {
    let params = new HttpParams();
    if (codigoVendedor) {
      params = params.set('codigoVendedor', codigoVendedor);
    }
    return this.httpClient.get<ClientesPosicionesDTO>(this.url, { params });
  }
}
