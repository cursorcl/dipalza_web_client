import { Component, EventEmitter, Input, Output } from '@angular/core';
import { VendedorColorDTO } from '../models/model';

/** Vendedor distinto al indicado que ya usa ese color (sin distinguir mayúsculas), o null. */
export function buscarConflictoColor(
  color: string | null,
  codigoVendedor: string | null,
  tipoVendedor: string | null,
  ocupados: VendedorColorDTO[]
): VendedorColorDTO | null {
  if (!color) {
    return null;
  }
  const buscado = color.toLowerCase();
  return ocupados.find(o =>
    o.color?.toLowerCase() === buscado && !(o.codigo === codigoVendedor && o.tipo === tipoVendedor)) ?? null;
}

@Component({
  selector: 'app-selector-color-vendedor',
  templateUrl: './selector-color-vendedor.component.html',
  styleUrl: './selector-color-vendedor.component.scss'
})
export class SelectorColorVendedorComponent {
  // Color elegido; null = Automático (el mapa asigna uno derivado del código).
  @Input() color: string | null = null;
  @Input() codigoVendedor: string | null = null;
  @Input() tipoVendedor: string | null = null;
  @Input() ocupados: VendedorColorDTO[] = [];
  @Output() colorCambiado = new EventEmitter<string | null>();

  // Color neutro del pin y del selector mientras está en Automático.
  readonly colorNeutro = '#9e9e9e';

  get conflicto(): VendedorColorDTO | null {
    return buscarConflictoColor(this.color, this.codigoVendedor, this.tipoVendedor, this.ocupados);
  }

  alElegir(evento: Event): void {
    this.colorCambiado.emit((evento.target as HTMLInputElement).value);
  }

  automatico(): void {
    this.colorCambiado.emit(null);
  }
}
