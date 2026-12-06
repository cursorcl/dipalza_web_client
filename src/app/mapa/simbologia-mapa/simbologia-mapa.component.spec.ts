import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SimbologiaMapaComponent } from './simbologia-mapa.component';

describe('SimbologiaMapaComponent', () => {
  let fixture: ComponentFixture<SimbologiaMapaComponent>;
  let component: SimbologiaMapaComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SimbologiaMapaComponent] }).compileComponents();
    fixture = TestBed.createComponent(SimbologiaMapaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const textos = (): string[] =>
    Array.from(fixture.nativeElement.querySelectorAll('.simbologia__texto') as NodeListOf<HTMLElement>)
      .map(t => t.textContent!.trim());

  it('describe cada símbolo del mapa', () => {
    expect(textos()).toEqual([
      'Posición más reciente del vendedor',
      'Recorrido del vendedor',
      'Inicio del recorrido',
      'Parada (el vendedor se detuvo)',
      'Fin del recorrido',
      'Venta, con su número en el orden del día',
      'Varias ventas en el mismo lugar',
      'Venta hecha lejos de la ubicación registrada del cliente',
      'Cliente con ubicación registrada',
      'Cliente sin vendedor asignado'
    ]);
  });

  it('las muestras son los mismos dibujos del mapa (SVG y marcas de venta)', () => {
    const muestras = fixture.nativeElement.querySelectorAll('.simbologia__muestra') as NodeListOf<HTMLElement>;
    expect(muestras[2].querySelector('polygon')).not.toBeNull();
    expect(muestras[7].querySelector('.venta-badge-lejos')).not.toBeNull();
    expect(muestras[8].querySelector('svg')).not.toBeNull();
  });

  it('se cierra con el botón y con Escape', () => {
    let cierres = 0;
    component.cerrar.subscribe(() => cierres++);

    (fixture.nativeElement.querySelector('.simbologia__cerrar') as HTMLButtonElement).click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(cierres).toBe(2);
  });
});
