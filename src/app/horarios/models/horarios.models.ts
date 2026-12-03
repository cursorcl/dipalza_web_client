export type OrigenAgenda = 'ESPECIAL' | 'FERIADO' | 'VENDEDOR' | 'BASE';

export interface DiaHorario {
  /** 1 = lunes ... 7 = domingo */
  diaSemana: number;
  trabaja: boolean;
  /** 'HH:mm' */
  entrada: string | null;
  salida: string | null;
}

export interface HorarioSemanal {
  /** Siempre 7, en orden 1..7 */
  dias: DiaHorario[];
  minutosSemana: number;
}

export interface HorarioVendedorFila {
  codigo: string;
  tipo: string;
  nombre: string;
  usaBase: boolean;
  minutosSemana: number;
}

export interface DiaAgenda {
  fecha: string;
  trabaja: boolean;
  entrada: string | null;
  salida: string | null;
  origen: OrigenAgenda;
}

export interface Feriado {
  fecha: string;
  descripcion: string;
  origen: 'IMPORTADO' | 'MANUAL';
}

export interface HorarioEspecial {
  codigo: string;
  tipo: string;
  fecha: string;
  trabaja: boolean;
  entrada: string | null;
  salida: string | null;
  motivo: string | null;
}

export interface JornadaFila {
  codigo: string;
  tipo: string;
  nombre: string;
  fecha: string;
  trabajaProgramado: boolean;
  entradaProgramada: string | null;
  salidaProgramada: string | null;
  origenProgramado: string;
  /** ISO yyyy-MM-ddTHH:mm:ss */
  inicio: string | null;
  termino: string | null;
  ultimaActividad: string | null;
  origenTermino: 'BLOQUEO' | 'CIERRE_AUTOMATICO' | null;
  algunEventoSinSenal: boolean;
  minutosProgramados: number;
  minutosReales: number | null;
}
