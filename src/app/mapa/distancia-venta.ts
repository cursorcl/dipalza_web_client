import { VentaPosicionDTO } from './models/model';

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

/** Un grupo se marca como "lejos del cliente" (cambia de forma) si alguna de sus ventas lo está. */
export function grupoLejos(ventas: VentaPosicionDTO[]): boolean {
  return ventas.some(ventaLejos);
}
