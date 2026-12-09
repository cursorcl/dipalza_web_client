import * as L from 'leaflet';
import { CLAVE_VISTA_MAPA, guardarVistaMapa, leerVistaMapa } from './vista-mapa';

describe('vista-mapa', () => {
  afterEach(() => localStorage.removeItem(CLAVE_VISTA_MAPA));

  it('leerVistaMapa_sinNada_devuelveNull', () => {
    localStorage.removeItem(CLAVE_VISTA_MAPA);
    expect(leerVistaMapa()).toBeNull();
  });

  it('leerVistaMapa_jsonInvalidoOIncompleto_devuelveNull', () => {
    localStorage.setItem(CLAVE_VISTA_MAPA, '{no es json');
    expect(leerVistaMapa()).toBeNull();
    localStorage.setItem(CLAVE_VISTA_MAPA, JSON.stringify({ lat: -33, lng: -71 }));
    expect(leerVistaMapa()).toBeNull();
    localStorage.setItem(CLAVE_VISTA_MAPA, JSON.stringify({ lat: '-33', lng: -71, zoom: 10 }));
    expect(leerVistaMapa()).toBeNull();
  });

  it('guardarYLeer_devuelveCentroYZoomDelMapa', () => {
    const el = document.createElement('div');
    el.style.width = el.style.height = '200px';
    document.body.appendChild(el);
    const map = L.map(el).setView([-32.5, -71.4], 11);

    guardarVistaMapa(map);

    expect(leerVistaMapa()).toEqual({ lat: -32.5, lng: -71.4, zoom: 11 });
    map.remove();
    el.remove();
  });

  it('guardarVistaMapa_storageQueFalla_noLanza', () => {
    const storage = { setItem: () => { throw new Error('QuotaExceeded'); } } as unknown as Storage;
    const map = { getCenter: () => L.latLng(-33, -71), getZoom: () => 10 } as unknown as L.Map;
    expect(() => guardarVistaMapa(map, storage)).not.toThrow();
  });
});
