import { ClientePosicionDTO } from './models/model';
import { COLOR_CLIENTE, contenidoPopupCliente, iconoCliente, textoContador } from './capa-clientes';

const cliente = (parcial: Partial<ClientePosicionDTO> = {}): ClientePosicionDTO => ({
  rut: '1-9', codigo: 'C1', razon: 'Almacén Uno', direccion: 'Calle 1',
  latitud: -33.4, longitud: -70.6, precisionM: 10,
  registradaEn: '2026-12-05T09:59:00', codigoVendedorRegistro: '007', tipoVendedorRegistro: '0',
  ...parcial
});

describe('capa-clientes', () => {
  it('textoContador', () => {
    expect(textoContador(34, 120)).toBe('34 de 120 clientes registrados');
  });

  it('popupCliente muestra razón, dirección, fecha y vendedor', () => {
    const html = contenidoPopupCliente(cliente(), 'Juan Pérez');
    expect(html).toContain('<b>Almacén Uno</b>');
    expect(html).toContain('Calle 1');
    expect(html).toContain('Registrado el 05-12-2026 09:59 por Juan Pérez');
  });

  it('popupCliente_escapaHtml', () => {
    const html = contenidoPopupCliente(cliente({ razon: '<b>X</b>', direccion: '<i>Y</i>' }), '<u>V</u>');
    expect(html).toContain('&lt;b&gt;X&lt;/b&gt;');
    expect(html).toContain('&lt;i&gt;Y&lt;/i&gt;');
    expect(html).toContain('&lt;u&gt;V&lt;/u&gt;');
    expect(html).not.toContain('<b>X</b>');
  });

  it('popupCliente_razonYDireccionNulas_noLanza', () => {
    const html = contenidoPopupCliente(cliente({ razon: null, direccion: null }), 'Juan');
    expect(html).toContain('Registrado el 05-12-2026 09:59 por Juan');
    expect(html).not.toContain('null');
    expect(html).not.toContain('<br><br>');
  });

  it('iconoCliente_conColor', () => {
    const html = (c?: string) => (iconoCliente(c).options.html as string);
    expect(html('#112233')).toContain('fill="#112233"');
    expect(html()).toContain(`fill="${COLOR_CLIENTE}"`);
  });
});
