import * as L from 'leaflet';
import { formatRut } from 'app/utils/rut-formatter';
import { ClientePosicionDTO } from './models/model';

/** Color del pin de un cliente sin vendedor asignado. */
export const COLOR_CLIENTE = '#2e86c1';

function pin(html: string, className: string): L.DivIcon {
  return L.divIcon({
    html,
    className,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
    tooltipAnchor: [16, -32],
  });
}

/** Pin en forma de gota de los vendedores, con el color del vendedor. */
export function iconoVendedor(color: string): L.DivIcon {
  return pin(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="32" height="32">
      <path fill="${color}" stroke="#FFFFFF" stroke-width="1"
        d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-12-7z"/>
      <circle fill="#FFFFFF" cx="12" cy="9" r="4"/>
    </svg>`, 'custom-vendedor-icon');
}

/**
 * Marcador del cliente: el mismo pin de los vendedores (para mantener el anclaje en la punta),
 * con una persona blanca dentro, igual al ícono del botón Clientes. El color es el de su vendedor.
 */
export function iconoCliente(color: string = COLOR_CLIENTE): L.DivIcon {
  return pin(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="32" height="32" aria-hidden="true">
      <path fill="${color}" stroke="#FFFFFF" stroke-width="1"
        d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
      <circle fill="#FFFFFF" cx="12" cy="7.3" r="2.1"/>
      <path fill="#FFFFFF" d="M8.4 12.6c0-2 1.6-3.3 3.6-3.3s3.6 1.3 3.6 3.3z"/>
    </svg>`, 'custom-vendedor-icon icono-cliente');
}

export function escaparHtml(texto: string): string {
  return texto.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

export function textoContador(registrados: number, total: number): string {
  return `${registrados} de ${total} clientes registrados`;
}

/** Popup del cliente con forma de tarjeta: nombre como título y debajo RUT, dirección (si tiene) y vendedor. */
export function contenidoPopupCliente(c: ClientePosicionDTO, nombreVendedor: string): string {
  const detalle = [formatRut(c.rut), c.direccion, nombreVendedor]
    .filter(linea => !!linea)
    .map(linea => `<div>${escaparHtml(linea!)}</div>`)
    .join('');
  return `<div class="popup-cliente"><div class="popup-cliente__titulo">${escaparHtml(c.razon ?? '')}</div>`
    + `<div class="popup-cliente__detalle">${detalle}</div></div>`;
}

/** Nombre del vendedor que registró la posición; si no está en el padrón, su código. */
export function nombreVendedorRegistro(padron: { codigo: string; nombre: string }[], codigo: string): string {
  return padron.find(v => v.codigo.trim() === codigo.trim())?.nombre ?? codigo;
}
