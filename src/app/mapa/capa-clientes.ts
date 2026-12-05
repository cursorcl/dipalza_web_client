import { ClientePosicionDTO } from './models/model';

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
