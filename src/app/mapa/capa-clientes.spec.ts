import { ClientePosicionDTO } from './models/model';
import { COLOR_CLIENTE, contenidoPopupCliente, iconoCliente, iconoVendedor, textoContador } from './capa-clientes';

const cliente = (parcial: Partial<ClientePosicionDTO> = {}): ClientePosicionDTO => ({
  rut: '0054251009', codigo: 'C1', razon: 'Almacén Uno', direccion: 'Calle 1',
  latitud: -33.4, longitud: -70.6, precisionM: 10,
  registradaEn: '2026-12-05T09:59:00', codigoVendedorRegistro: '007', tipoVendedorRegistro: '0',
  ...parcial
});

describe('capa-clientes', () => {
  it('textoContador', () => {
    expect(textoContador(34, 120)).toBe('34 de 120 clientes registrados');
  });

  it('popupCliente muestra nombre, rut, dirección y vendedor', () => {
    const html = contenidoPopupCliente(cliente(), 'Juan Pérez');
    expect(html).toBe('<div class="popup-cliente"><div class="popup-cliente__titulo">Almacén Uno</div>'
      + '<div class="popup-cliente__detalle"><div>5.425.100-9</div><div>Calle 1</div><div>Juan Pérez</div></div></div>');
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
    expect(html).toContain('<div class="popup-cliente__detalle"><div>5.425.100-9</div><div>Juan</div></div>');
    expect(html).not.toContain('null');
    expect(html).not.toContain('<div></div>');
  });

  it('iconoCliente es un pin azul con una persona y la punta como anclaje', () => {
    const icono = iconoCliente();
    expect(COLOR_CLIENTE).toBe('#2e86c1');
    expect(icono.options.className).toContain('icono-cliente');
    expect(icono.options.html as string).toContain(`fill="${COLOR_CLIENTE}"`);
    expect(icono.options.html as string).toContain('<circle fill="#FFFFFF" cx="12" cy="7.3"');
    expect(icono.options.iconAnchor).toEqual([16, 32]);
  });

  it('iconoCliente_conColor', () => {
    const html = (c?: string) => (iconoCliente(c).options.html as string);
    expect(html('#112233')).toContain('fill="#112233"');
    expect(html()).toContain(`fill="${COLOR_CLIENTE}"`);
  });

  it('iconoVendedor es el pin de siempre, sin la persona del cliente', () => {
    const icono = iconoVendedor('#112233');
    expect(icono.options.html as string).toContain('fill="#112233"');
    expect(icono.options.html as string).toContain('cx="12" cy="9" r="4"');
    expect(icono.options.className).not.toContain('icono-cliente');
  });
});
