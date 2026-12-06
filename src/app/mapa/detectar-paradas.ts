import * as L from 'leaflet';
import { HistorialPosicionDTO } from './models/model';

export interface NodoParada {
  numero: number;
  latitud: number;
  longitud: number;
  comienzo: string;
  fin: string;
  esInicio: boolean;
  esFin: boolean;
  esParada: boolean;
}

export function detectarParadas(
  puntos: HistorialPosicionDTO[],
  radioMetros = 100,
  duracionMinimaMs = 10 * 60 * 1000
): NodoParada[] {
  if (puntos.length === 0) {
    return [];
  }

  if (puntos.length === 1) {
    const p = puntos[0];
    return [{
      numero: 1,
      latitud: p.latitud,
      longitud: p.longitud,
      comienzo: p.fechaHora,
      fin: p.fechaHora,
      esInicio: true,
      esFin: true,
      esParada: true
    }];
  }

  const grupos: HistorialPosicionDTO[][] = [[puntos[0]]];
  for (let i = 1; i < puntos.length; i++) {
    const punto = puntos[i];
    const grupoActual = grupos[grupos.length - 1];
    const referencia = grupoActual[0];
    const distancia = L.latLng(referencia.latitud, referencia.longitud)
      .distanceTo(L.latLng(punto.latitud, punto.longitud));

    if (distancia <= radioMetros) {
      grupoActual.push(punto);
    } else {
      grupos.push([punto]);
    }
  }

  const nodosSinNumero: Omit<NodoParada, 'numero'>[] = [];

  grupos.forEach((grupo, indice) => {
    const primero = grupo[0];
    const ultimo = grupo[grupo.length - 1];
    const duracionMs = new Date(ultimo.fechaHora).getTime() - new Date(primero.fechaHora).getTime();
    const esPrimerGrupo = indice === 0;
    const esUltimoGrupo = indice === grupos.length - 1;

    if (duracionMs >= duracionMinimaMs) {
      const latitud = grupo.reduce((suma, p) => suma + p.latitud, 0) / grupo.length;
      const longitud = grupo.reduce((suma, p) => suma + p.longitud, 0) / grupo.length;
      nodosSinNumero.push({
        latitud,
        longitud,
        comienzo: primero.fechaHora,
        fin: ultimo.fechaHora,
        esInicio: esPrimerGrupo,
        esFin: esUltimoGrupo,
        esParada: true
      });
      return;
    }

    if (esPrimerGrupo) {
      nodosSinNumero.push({
        latitud: primero.latitud,
        longitud: primero.longitud,
        comienzo: primero.fechaHora,
        fin: primero.fechaHora,
        esInicio: true,
        esFin: false,
        esParada: false
      });
    }
    if (esUltimoGrupo) {
      nodosSinNumero.push({
        latitud: ultimo.latitud,
        longitud: ultimo.longitud,
        comienzo: ultimo.fechaHora,
        fin: ultimo.fechaHora,
        esInicio: false,
        esFin: true,
        esParada: false
      });
    }
  });

  return nodosSinNumero.map((nodo, indice) => ({ ...nodo, numero: indice + 1 }));
}

/** Colores fijos de los puntos del recorrido (la línea lleva el color del vendedor). */
export const COLOR_NODO_INICIO = '#2ecc71';
export const COLOR_NODO_FIN = '#e74c3c';
export const COLOR_NODO_PARADA = '#85c1e9';

export function colorNodo(nodo: Pick<NodoParada, 'esInicio' | 'esFin'>): string {
  if (nodo.esInicio) return COLOR_NODO_INICIO;
  if (nodo.esFin) return COLOR_NODO_FIN;
  return COLOR_NODO_PARADA;
}

/** Ancho y alto del triángulo de un punto del recorrido, y su centro (donde cae la posición). */
export const TAMANO_NODO: [number, number] = [30, 28];
export const ANCLA_NODO: [number, number] = [15, 18];

/**
 * Punto del recorrido: triángulo con el número, para no confundirse con los círculos
 * de las ventas ni con la línea, que llevan el color del vendedor.
 */
export function htmlNodo(numero: number, color: string): string {
  const [ancho, alto] = TAMANO_NODO;
  return `<svg class="nodo-parada-triangulo" xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}" aria-hidden="true">`
    + `<polygon points="15,2 28,26 2,26" fill="${color}" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>`
    + `<text x="15" y="22" text-anchor="middle" font-size="${numero >= 10 ? 9 : 11}" font-weight="bold" fill="#FFFFFF"`
    + ` stroke="rgba(0,0,0,0.6)" stroke-width="2" paint-order="stroke">${numero}</text></svg>`;
}
