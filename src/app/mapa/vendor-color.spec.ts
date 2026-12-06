import { colorAutomaticoHex, colorForVendedor, colorVendedor, hslAHex } from './vendor-color';

describe('colorForVendedor', () => {
  it('devuelve siempre el mismo color para la misma key', () => {
    const color1 = colorForVendedor('001_0');
    const color2 = colorForVendedor('001_0');
    expect(color1).toBe(color2);
  });

  it('devuelve un color con el formato de la paleta generada', () => {
    const color = colorForVendedor('002_0');
    expect(color).toMatch(/^hsl\(\d+(\.\d+)?, 70%, 50%\)$/);
  });

  it('no depende del orden de las llamadas (sin estado compartido mutable)', () => {
    const colorA = colorForVendedor('AAA_0');
    colorForVendedor('BBB_0');
    colorForVendedor('CCC_0');
    const colorAOtraVez = colorForVendedor('AAA_0');
    expect(colorAOtraVez).toBe(colorA);
  });

  it('distintas keys pueden caer en distinto color', () => {
    const color1 = colorForVendedor('001_0');
    const color2 = colorForVendedor('999_1');
    // No garantizamos que siempre difieran (hay solo 20 colores),
    // pero para estas dos keys concretas sí deben diferir.
    expect(color1).not.toBe(color2);
  });
});

describe('colorVendedor', () => {
  const padron = [
    { codigo: '001', tipo: '0', nombre: 'Juan', color: '#112233' },
    { codigo: '002', tipo: '0', nombre: 'Ana', color: null },
  ];

  it('colorVendedor_usaElDelPadron', () => {
    expect(colorVendedor(padron, '001 ', '0')).toBe('#112233');
  });

  it('colorVendedor_sinColor_automatico', () => {
    expect(colorVendedor(padron, '002', '0')).toBe(colorForVendedor('002_0'));
    expect(colorVendedor(padron, '999', '0')).toBe(colorForVendedor('999_0'));
    expect(colorVendedor(padron, '001', '1')).toBe(colorForVendedor('001_1'));
  });
});

describe('colorAutomaticoHex', () => {
  it('convierte el automático del mapa a #rrggbb (mismo color que el pin)', () => {
    // hsl(0, 70%, 50%) = #d92626
    expect(hslAHex('hsl(0, 70%, 50%)')).toBe('#d92626');
    expect(hslAHex('hsl(120, 70%, 50%)')).toBe('#26d926');
  });

  it('usa la misma clave codigo_tipo que el mapa', () => {
    expect(colorAutomaticoHex('001', '1')).toBe(hslAHex(colorForVendedor('001_1')));
    expect(colorAutomaticoHex('001', '1')).toMatch(/^#[0-9a-f]{6}$/);
  });
});
