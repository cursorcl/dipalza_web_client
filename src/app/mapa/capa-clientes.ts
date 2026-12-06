import * as L from 'leaflet';
import { ClientePosicionDTO } from './models/model';

/** Color del pin de un cliente sin vendedor asignado. */
export const COLOR_CLIENTE = '#2e86c1';

/** Pin en forma de gota (también lo usan los marcadores de vendedor). */
export function iconoCliente(color: string = COLOR_CLIENTE): L.DivIcon {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="32" height="32">
      <path fill="${color}" stroke="#FFFFFF" stroke-width="1" 
        d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-12-7z"/>
      <circle fill="#FFFFFF" cx="12" cy="9" r="4"/>
    </svg>
  `;
  return L.divIcon({
    html: svg,
    className: 'custom-vendedor-icon',
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
    tooltipAnchor: [16, -32],
  });
}


export function escaparHtml(texto: string): string {
  return texto.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

export function textoContador(registrados: number, total: number): string {
  return `${registrados} de ${total} clientes registrados`;
}

/** Convierte "2026-12-05T09:59:00" (hora Chile, sin zona) a "05-12-2026 09:59" sin pasar por Date. */
function formatearFecha(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(iso);
  return m ? `${m[3]}-${m[2]}-${m[1]} ${m[4]}:${m[5]}` : iso;
}

export function contenidoPopupCliente(c: ClientePosicionDTO, nombreVendedor: string): string {
  const direccion = c.direccion ? `${escaparHtml(c.direccion)}<br>` : '';
  return `<b>${escaparHtml(c.razon ?? '')}</b><br>${direccion}`
    + `Registrado el ${formatearFecha(c.registradaEn)} por ${escaparHtml(nombreVendedor)}`;
}

/** Nombre del vendedor que registró la posición; si no está en el padrón, su código. */
export function nombreVendedorRegistro(padron: { codigo: string; nombre: string }[], codigo: string): string {
  return padron.find(v => v.codigo.trim() === codigo.trim())?.nombre ?? codigo;
}
