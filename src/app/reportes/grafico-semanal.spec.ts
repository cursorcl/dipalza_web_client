import { graficoSemanal } from './grafico-semanal';
import { PuntoSemanal } from './models/reporte-clientes.models';

const puntos: PuntoSemanal[] = [
  { semana: '2026-11-30', cartera: 40, atendidos: 12 },
  { semana: '2026-12-07', cartera: null, atendidos: 15 }
];

describe('graficoSemanal', () => {
  it('tieneDosSeriesCarteraYAtendidos', () => {
    const c = graficoSemanal(puntos);
    expect(c.type).toBe('line');
    expect(c.data.datasets.map(d => d.label)).toEqual(['Cartera', 'Atendidos']);
    expect(c.data.datasets[0].data).toEqual([40, null]);
    expect(c.data.datasets[1].data).toEqual([12, 15]);
  });

  it('etiquetasDdMmmEnEsCl', () => {
    const etiquetas = graficoSemanal(puntos).data.labels as string[];
    expect(etiquetas[0]).toMatch(/^30-nov/);
    expect(etiquetas[1]).toMatch(/^07-dic/);
  });

  it('semanaSinFoto_dejaHueco', () => {
    const c = graficoSemanal(puntos);
    expect(c.data.datasets[0].data[1]).toBeNull();
    expect(c.data.datasets.every(d => (d as { spanGaps?: boolean }).spanGaps === false)).toBeTrue();
  });

  it('ejeYComienzaEnCero', () => {
    const y = graficoSemanal(puntos).options?.scales?.['y'] as { beginAtZero?: boolean };
    expect(y.beginAtZero).toBeTrue();
  });
});
