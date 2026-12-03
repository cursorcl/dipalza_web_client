import { ComponentFixture } from '@angular/core/testing';

/**
 * ngx-datatable mide su contenedor antes de pintar las filas: se le da un ancho
 * fijo y se espera a que termine de calcular para poder consultar el DOM.
 */
export async function esperarTabla(fixture: ComponentFixture<unknown>): Promise<void> {
  (fixture.nativeElement as HTMLElement).style.cssText = 'display:block;width:1200px';
  for (let i = 0; i < 2; i++) {
    await new Promise(resolver => setTimeout(resolver, 100));
    fixture.detectChanges();
  }
}

/** Evento `input` como el que dispara el buscador. */
export function escribirBusqueda(fixture: ComponentFixture<unknown>, selector: string, texto: string): void {
  const caja = (fixture.nativeElement as HTMLElement).querySelector(selector) as HTMLInputElement;
  caja.value = texto;
  caja.dispatchEvent(new Event('input'));
  fixture.detectChanges();
}
