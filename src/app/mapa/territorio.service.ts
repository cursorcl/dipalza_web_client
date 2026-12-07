import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'environments/environment';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { Observable, shareReplay } from 'rxjs';
import { TerritorioDTO } from './models/model';

export type GeoComunas = FeatureCollection<Polygon | MultiPolygon, { comuna: string }>;

/** Límites comunales de la Región de Valparaíso (OpenStreetMap); se generan con dipalza_server/docs/territorio. */
export const URL_COMUNAS = 'assets/territorio/comunas-valparaiso.geojson';

@Injectable({
  providedIn: 'root'
})
export class TerritorioService {
  private url = `${environment.apiUrl}/territorio`;
  private httpClient = inject(HttpClient);
  private comunas$?: Observable<GeoComunas>;

  /** Reparto en vivo de los clientes activos por comuna, vendedor y ruta. */
  obtener(): Observable<TerritorioDTO> {
    return this.httpClient.get<TerritorioDTO>(this.url);
  }

  /** Polígonos de las comunas: no cambian, se piden una sola vez por sesión. */
  comunas(): Observable<GeoComunas> {
    this.comunas$ ??= this.httpClient.get<GeoComunas>(URL_COMUNAS).pipe(shareReplay(1));
    return this.comunas$;
  }
}
