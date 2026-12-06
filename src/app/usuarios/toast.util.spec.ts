import { mensajeError } from './toast.util';

describe('mensajeError', () => {
  it('conMensajeDelServer_loDevuelve', () => {
    expect(mensajeError({ error: { message: 'Del server' } }, 'Respaldo')).toBe('Del server');
  });

  it('sinMensaje_devuelveRespaldo', () => {
    expect(mensajeError({ error: {} }, 'Respaldo')).toBe('Respaldo');
    expect(mensajeError(new Error('x'), 'Respaldo')).toBe('Respaldo');
  });

  it('mensajeVacio_devuelveRespaldo', () => {
    expect(mensajeError({ error: { message: '' } }, 'Respaldo')).toBe('Respaldo');
  });

  it('nullOUndefined_devuelveRespaldo', () => {
    expect(mensajeError(null, 'Respaldo')).toBe('Respaldo');
    expect(mensajeError(undefined, 'Respaldo')).toBe('Respaldo');
  });
});
