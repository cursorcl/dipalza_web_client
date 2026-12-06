import { Component, EventEmitter, HostListener, inject, Output } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { iconoCliente, iconoVendedor } from '../capa-clientes';
import { COLOR_NODO_FIN, COLOR_NODO_INICIO, COLOR_NODO_PARADA, htmlNodo } from '../detectar-paradas';

/** Color de muestra para los símbolos que en el mapa llevan el color de cada vendedor. */
export const COLOR_EJEMPLO = '#e67e22';

export interface SimboloMapa {
  muestra: SafeHtml;
  texto: string;
}

const badgeVenta = (etiqueta: string, clases = ''): string =>
  `<div class="venta-badge ${clases}" style="background:${COLOR_EJEMPLO};">${etiqueta}</div>`;

const lineaRecorrido = (): string =>
  `<svg width="30" height="14" viewBox="0 0 30 14" aria-hidden="true">`
  + `<path d="M2 11 C10 2, 20 12, 28 3" stroke="${COLOR_EJEMPLO}" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.8"/></svg>`;

/**
 * Panel con el significado de cada símbolo del mapa. Las muestras se generan con las mismas
 * funciones que dibujan el mapa, para que no se desfasen si cambia un ícono.
 */
@Component({
  selector: 'app-simbologia-mapa',
  templateUrl: './simbologia-mapa.component.html',
  styleUrl: './simbologia-mapa.component.scss'
})
export class SimbologiaMapaComponent {
  @Output() cerrar = new EventEmitter<void>();

  private sanitizer = inject(DomSanitizer);

  // HTML propio y estático (sin datos del usuario): se marca como confiable para conservar los SVG.
  private seguro = (html: string): SafeHtml => this.sanitizer.bypassSecurityTrustHtml(html);

  readonly grupos: { titulo: string; simbolos: SimboloMapa[] }[] = [
    {
      titulo: 'Vendedores',
      simbolos: [
        { muestra: this.seguro(iconoVendedor(COLOR_EJEMPLO).options.html as string), texto: 'Posición más reciente del vendedor' },
        { muestra: this.seguro(lineaRecorrido()), texto: 'Recorrido del vendedor' }
      ]
    },
    {
      titulo: 'Puntos del recorrido',
      simbolos: [
        { muestra: this.seguro(htmlNodo(1, COLOR_NODO_INICIO)), texto: 'Inicio del recorrido' },
        { muestra: this.seguro(htmlNodo(2, COLOR_NODO_PARADA)), texto: 'Parada (el vendedor se detuvo)' },
        { muestra: this.seguro(htmlNodo(3, COLOR_NODO_FIN)), texto: 'Fin del recorrido' }
      ]
    },
    {
      titulo: 'Ventas',
      simbolos: [
        { muestra: this.seguro(badgeVenta('1')), texto: 'Venta, con su número en el orden del día' },
        { muestra: this.seguro(badgeVenta('×2', 'venta-badge-pila')), texto: 'Varias ventas en el mismo lugar' },
        { muestra: this.seguro(badgeVenta('1', 'venta-badge-lejos')), texto: 'Venta hecha lejos de la ubicación registrada del cliente' }
      ]
    },
    {
      titulo: 'Clientes',
      simbolos: [
        { muestra: this.seguro(iconoCliente(COLOR_EJEMPLO).options.html as string), texto: 'Cliente con ubicación registrada' },
        { muestra: this.seguro(iconoCliente().options.html as string), texto: 'Cliente sin vendedor asignado' }
      ]
    }
  ];

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.cerrar.emit();
  }
}
