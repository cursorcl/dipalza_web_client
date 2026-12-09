import * as L from 'leaflet';

/** Clave en localStorage con la última vista del mapa (centro y zoom) que dejó el usuario. */
export const CLAVE_VISTA_MAPA = 'dipalza.mapa.vista';

export interface VistaGuardada {
  lat: number;
  lng: number;
  zoom: number;
}

/** La vista guardada, o null si no hay (primera vez), está corrupta o el navegador no deja leerla. */
export function leerVistaMapa(storage: Storage = localStorage): VistaGuardada | null {
  try {
    const texto = storage.getItem(CLAVE_VISTA_MAPA);
    if (!texto) return null;
    const vista = JSON.parse(texto) as Partial<VistaGuardada>;
    const valida = [vista.lat, vista.lng, vista.zoom].every(n => typeof n === 'number' && Number.isFinite(n));
    return valida ? { lat: vista.lat!, lng: vista.lng!, zoom: vista.zoom! } : null;
  } catch {
    return null;
  }
}

/** Guarda centro y zoom actuales; si el navegador no deja escribir (modo privado, cuota), se ignora. */
export function guardarVistaMapa(map: L.Map, storage: Storage = localStorage): void {
  const centro = map.getCenter();
  const vista: VistaGuardada = { lat: centro.lat, lng: centro.lng, zoom: map.getZoom() };
  try {
    storage.setItem(CLAVE_VISTA_MAPA, JSON.stringify(vista));
  } catch {
    // Sin persistencia el mapa sigue funcionando; la próxima vez parte con el territorio.
  }
}
