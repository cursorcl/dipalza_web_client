import {
  formatearFecha, formatearHora, formatearMinutos, minutosDia, nombreDiaSemana, minutosSemana, textoOrigen, tramoValido,
  COLACION_MINUTOS, LIMITE_SEMANAL_MINUTOS, NOMBRES_DIAS
} from './formato-horarios';
import { DiaHorario } from './models/horarios.models';

const dia = (n: number, trabaja = true, entrada: string | null = '09:00', salida: string | null = '17:24'): DiaHorario =>
  ({ diaSemana: n, trabaja, entrada, salida });

describe('formato-horarios', () => {
  it('constantes', () => {
    expect(COLACION_MINUTOS).toBe(60);
    expect(LIMITE_SEMANAL_MINUTOS).toBe(2520);
    expect(NOMBRES_DIAS[0]).toBe('Lunes');
    expect(NOMBRES_DIAS[6]).toBe('Domingo');
  });

  it('minutosDia_base_504', () => {
    expect(minutosDia(dia(1, true, '09:00', '18:24'))).toBe(504);
  });

  it('minutosSemana_base_2520', () => {
    const dias = [1, 2, 3, 4, 5].map(n => dia(n, true, '09:00', '18:24'))
      .concat([dia(6, false, null, null), dia(7, false, null, null)]);
    expect(minutosSemana(dias)).toBe(2520);
  });

  it('minutosDia_salidaAntesQueEntrada_0', () => {
    expect(minutosDia(dia(1, true, '18:00', '09:00'))).toBe(0);
  });

  it('minutosDia_noTrabaja_0', () => {
    expect(minutosDia(dia(6, false, '09:00', '18:00'))).toBe(0);
  });

  it('tramoValido_menosDeUnaHora_false', () => {
    expect(tramoValido(dia(1, true, '09:00', '09:50'))).toBeFalse();
    expect(tramoValido(dia(1, true, '09:00', '10:00'))).toBeFalse();
    expect(tramoValido(dia(1, true, null, '10:00'))).toBeFalse();
  });

  it('tramoValido_masDeUnaHora_true', () => {
    expect(tramoValido(dia(1, true, '09:00', '10:01'))).toBeTrue();
  });

  it('tramoValido_noTrabaja_true', () => {
    expect(tramoValido(dia(6, false, null, null))).toBeTrue();
  });

  it('formatearMinutos', () => {
    expect(formatearMinutos(2520)).toBe('42 h 00 min');
    expect(formatearMinutos(504)).toBe('8 h 24 min');
    expect(formatearMinutos(0)).toBe('0 h 00 min');
    expect(formatearMinutos(null)).toBe('—');
  });

  it('formatearFecha', () => {
    expect(formatearFecha('2026-12-25')).toBe('25-12-2026');
    expect(formatearFecha('2026-12-25T10:00:00')).toBe('25-12-2026');
    expect(formatearFecha(null)).toBe('—');
  });

  it('formatearHora', () => {
    expect(formatearHora('2026-12-02T09:07:00')).toBe('09:07');
    expect(formatearHora(null)).toBe('—');
  });

  it('textoOrigen', () => {
    expect(textoOrigen('BASE')).toBe('Horario base');
    expect(textoOrigen('VENDEDOR')).toBe('Horario del vendedor');
    expect(textoOrigen('FERIADO')).toBe('Feriado');
    expect(textoOrigen('ESPECIAL')).toBe('Horario especial');
    expect(textoOrigen('BLOQUEO')).toBe('Bloqueo de la app');
    expect(textoOrigen('CIERRE_AUTOMATICO')).toBe('Cierre automático');
    expect(textoOrigen('IMPORTADO')).toBe('Importado');
    expect(textoOrigen('MANUAL')).toBe('Manual');
    expect(textoOrigen(null)).toBe('—');
  });
});

describe('nombreDiaSemana', () => {
  it('2026-12-25 es Viernes sin desfase de zona horaria', () => {
    expect(nombreDiaSemana('2026-12-25')).toBe('Viernes');
  });

  it('2026-12-27 es Domingo y 2026-12-28 es Lunes', () => {
    expect(nombreDiaSemana('2026-12-27')).toBe('Domingo');
    expect(nombreDiaSemana('2026-12-28')).toBe('Lunes');
  });

  it('fecha vacía o inválida devuelve guion', () => {
    expect(nombreDiaSemana(null)).toBe('—');
    expect(nombreDiaSemana('basura')).toBe('—');
  });
});
