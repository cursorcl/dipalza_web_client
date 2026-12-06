import { VentaPosicionDTO } from './models/model';

/** Color de los marcadores de venta: distinto al de paradas, inicio (verde) y fin (rojo). */
export const COLOR_VENTA = '#8e44ad';
const COLOR_VENTA_LEJOS = '#dc3545';

export function etiquetaDistancia(metros: number | null | undefined): string {
  if (metros === null || metros === undefined) {
    return 'Cliente sin ubicación registrada';
  }
  if (metros >= 1000) {
    const km = (metros / 1000).toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return `A ${km} km del cliente`;
  }
  return `A ${Math.round(metros).toLocaleString('es-CL')} m del cliente`;
}

export function ventaLejos(v: VentaPosicionDTO): boolean {
  return v.lejosDelCliente === true;
}

export function colorGrupoVentas(ventas: VentaPosicionDTO[]): string {
  return ventas.some(ventaLejos) ? COLOR_VENTA_LEJOS : COLOR_VENTA;
}
