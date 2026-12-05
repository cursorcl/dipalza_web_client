import { VentaPosicionDTO } from './models/model';
import { COLOR_VENTA, colorGrupoVentas, etiquetaDistancia, ventaLejos } from './distancia-venta';

const venta = (parcial: Partial<VentaPosicionDTO> = {}): VentaPosicionDTO => ({
  numero: 1, ventaId: 1, nombreCliente: 'C', inicioHora: null, finHora: '2026-12-05T10:00:00',
  finLat: null, finLon: null, tiempoTotalMinutos: null, reaperturas: 0, total: 0,
  distanciaClienteMetros: null, lejosDelCliente: null,
  ...parcial
});

describe('distancia-venta', () => {
  it('etiquetaDistancia en metros', () => {
    expect(etiquetaDistancia(80)).toBe('A 80 m del cliente');
  });

  it('etiquetaDistancia en km con un decimal', () => {
    expect(etiquetaDistancia(1234)).toBe('A 1,2 km del cliente');
  });

  it('etiquetaDistancia_null', () => {
    expect(etiquetaDistancia(null)).toBe('Cliente sin ubicación registrada');
  });

  it('etiquetaDistancia_undefined', () => {
    expect(etiquetaDistancia(undefined)).toBe('Cliente sin ubicación registrada');
  });

  it('ventaLejos solo es true con lejosDelCliente === true', () => {
    expect(ventaLejos(venta({ lejosDelCliente: true }))).toBeTrue();
    expect(ventaLejos(venta({ lejosDelCliente: false }))).toBeFalse();
    expect(ventaLejos(venta({ lejosDelCliente: null }))).toBeFalse();
    expect(ventaLejos(venta({ lejosDelCliente: undefined as unknown as null }))).toBeFalse();
  });

  it('colorGrupo_algunaLejos_rojo', () => {
    expect(colorGrupoVentas([venta(), venta({ lejosDelCliente: true })])).toBe('#dc3545');
  });

  it('colorGrupo_sinDistancias_normal', () => {
    expect(colorGrupoVentas([venta(), venta()])).toBe(COLOR_VENTA);
    expect(COLOR_VENTA).toBe('#8e44ad');
  });
});
