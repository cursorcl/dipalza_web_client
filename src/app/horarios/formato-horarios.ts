import { DiaHorario } from './models/horarios.models';

export const COLACION_MINUTOS = 60;
export const LIMITE_SEMANAL_MINUTOS = 2520;
/** Horario por defecto al marcar que un día trabaja y no hay horas cargadas. */
export const HORARIO_BASE_ENTRADA = '09:00';
export const HORARIO_BASE_SALIDA = '18:24';
export const NOMBRES_DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

const ORIGENES: Record<string, string> = {
  BASE: 'Horario base',
  VENDEDOR: 'Horario del vendedor',
  FERIADO: 'Feriado',
  ESPECIAL: 'Horario especial',
  BLOQUEO: 'Bloqueo de la app',
  CIERRE_AUTOMATICO: 'Cierre automático',
  IMPORTADO: 'Importado',
  MANUAL: 'Manual'
};

function aMinutos(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** Minutos trabajados en el día, descontada la colación (mínimo 0). */
export function minutosDia(d: DiaHorario): number {
  if (!d.trabaja || !d.entrada || !d.salida) {
    return 0;
  }
  return Math.max(0, aMinutos(d.salida) - aMinutos(d.entrada) - COLACION_MINUTOS);
}

export function minutosSemana(dias: DiaHorario[]): number {
  return dias.reduce((total, d) => total + minutosDia(d), 0);
}

/** Un día que no trabaja es válido; si trabaja, salida − entrada debe superar la colación. */
export function tramoValido(d: DiaHorario): boolean {
  if (!d.trabaja) {
    return true;
  }
  if (!d.entrada || !d.salida) {
    return false;
  }
  return aMinutos(d.salida) - aMinutos(d.entrada) > COLACION_MINUTOS;
}

export function formatearMinutos(m: number | null): string {
  if (m === null || m === undefined) {
    return '—';
  }
  const horas = Math.floor(m / 60);
  const minutos = m % 60;
  return `${horas} h ${minutos.toString().padStart(2, '0')} min`;
}

/** 'yyyy-MM-dd' (o datetime) → 'dd-MM-yyyy'. */
export function formatearFecha(iso: string | null): string {
  if (!iso) {
    return '—';
  }
  const [anio, mes, dia] = iso.substring(0, 10).split('-');
  return `${dia}-${mes}-${anio}`;
}

/** 'yyyy-MM-ddTHH:mm:ss' → 'HH:mm'. */
export function formatearHora(isoDateTime: string | null): string {
  if (!isoDateTime) {
    return '—';
  }
  return isoDateTime.substring(11, 16);
}

export function textoOrigen(valor: string | null): string {
  if (!valor) {
    return '—';
  }
  return ORIGENES[valor] ?? valor;
}

/**
 * Nombre del día de la semana de una fecha 'yyyy-MM-dd'. Se construye con componentes locales
 * (no con new Date('yyyy-MM-dd'), que se interpreta en UTC y en Chile da el día anterior).
 */
export function nombreDiaSemana(iso: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!m) {
    return '—';
  }
  const fecha = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  // getDay(): 0 = domingo; NOMBRES_DIAS empieza en lunes.
  return NOMBRES_DIAS[(fecha.getDay() + 6) % 7];
}

/** 'yyyy-MM-dd' con componentes locales (toISOString es UTC y desfasa el día en la tarde-noche de Chile). */
export function fechaLocal(d: Date): string {
  const mes = (d.getMonth() + 1).toString().padStart(2, '0');
  const dia = d.getDate().toString().padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}
