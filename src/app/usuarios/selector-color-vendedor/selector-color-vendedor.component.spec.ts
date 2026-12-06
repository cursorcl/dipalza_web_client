import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SelectorColorVendedorComponent } from './selector-color-vendedor.component';
import { VendedorColorDTO } from '../models/model';
import { colorAutomaticoHex } from 'app/mapa/vendor-color';

describe('SelectorColorVendedorComponent', () => {
  let fixture: ComponentFixture<SelectorColorVendedorComponent>;
  let component: SelectorColorVendedorComponent;

  const ocupados: VendedorColorDTO[] = [
    { codigo: '002', tipo: '0', nombre: 'Ana Soto', color: '#FF0000' },
    { codigo: '001', tipo: '0', nombre: 'Juan Perez', color: '#00ff00' }
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SelectorColorVendedorComponent] }).compileComponents();
    fixture = TestBed.createComponent(SelectorColorVendedorComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('codigoVendedor', '001');
    fixture.componentRef.setInput('tipoVendedor', '0');
    fixture.componentRef.setInput('ocupados', ocupados);
  });

  function input(): HTMLInputElement {
    return fixture.nativeElement.querySelector('input[type="color"]');
  }

  it('muestraColorActual', () => {
    fixture.componentRef.setInput('color', '#123456');
    fixture.detectChanges();

    expect(input().value).toBe('#123456');
    expect(fixture.nativeElement.querySelector('label[for="' + input().id + '"]').textContent).toContain('Color en el mapa');
    expect(fixture.nativeElement.querySelector('svg path').getAttribute('fill')).toBe('#123456');
  });

  it('automatico_emiteNull', () => {
    fixture.componentRef.setInput('color', '#123456');
    fixture.detectChanges();
    const emitido: (string | null)[] = [];
    component.colorCambiado.subscribe(c => emitido.push(c));

    const boton: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(boton.textContent).toContain('Automático');
    boton.click();

    expect(emitido).toEqual([null]);
  });

  it('elegir un color lo emite', () => {
    fixture.componentRef.setInput('color', null);
    fixture.detectChanges();
    const emitido: (string | null)[] = [];
    component.colorCambiado.subscribe(c => emitido.push(c));

    input().value = '#abcdef';
    input().dispatchEvent(new Event('input'));

    expect(emitido).toEqual(['#abcdef']);
  });

  it('selector_colorOcupado_muestraAvisoYBloquea', () => {
    fixture.componentRef.setInput('color', '#ff0000');
    fixture.detectChanges();

    expect(component.conflicto).toEqual(ocupados[0]);
    expect(fixture.nativeElement.textContent).toContain('Ese color ya lo usa el vendedor Ana Soto.');
  });

  it('colorPropio_noEsConflicto', () => {
    fixture.componentRef.setInput('color', '#00FF00');
    fixture.detectChanges();

    expect(component.conflicto).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Ese color ya lo usa');
  });

  it('automatico_muestraElColorPorDefectoDelVendedor', () => {
    fixture.componentRef.setInput('color', null);
    fixture.detectChanges();

    const esperado = colorAutomaticoHex('001', '0');
    expect(input().value).toBe(esperado);
    expect(fixture.nativeElement.querySelector('svg path').getAttribute('fill')).toBe(esperado);
  });
});
