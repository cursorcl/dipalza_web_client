import { DecimalPipe } from '@angular/common';
import { Component, Input, ViewChild } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ImageCroppedEvent, ImageCropperComponent, ImageTransform } from 'ngx-image-cropper';

/** Medida de la foto que usa la balanza; el servidor rechaza cualquier otra. */
const ANCHO = 418;
const ALTO = 228;
const CALIDAD_JPEG = 0.8;
/** Las medidas del arrastre van en píxeles: el recortador las entrega así. */
const AJUSTE_INICIAL: ImageTransform = { scale: 1, rotate: 0, translateH: 0, translateV: 0, translateUnit: 'px' };

/** Diálogo para elegir y recortar la foto de un producto. Se cierra con el JPEG listo para subir. */
@Component({
  selector: 'app-foto-producto',
  imports: [DecimalPipe, ImageCropperComponent],
  templateUrl: './foto-producto.component.html',
  styleUrl: './foto-producto.component.scss'
})
export class FotoProductoComponent {
  @Input() nombreProducto = '';

  readonly ancho = ANCHO;
  readonly alto = ALTO;
  readonly proporcion = ANCHO / ALTO;

  @ViewChild(ImageCropperComponent) private recortador?: ImageCropperComponent;

  /** Acercamiento, inclinación y posición de la foto dentro del recuadro. */
  transform: ImageTransform = { ...AJUSTE_INICIAL };
  /** Grados de "Enderezar"; `transform.rotate` los suma a los giros de 90°. */
  inclinacion = 0;

  archivo: File | undefined;
  recorte: Blob | null = null;
  error = '';
  guardando = false;

  constructor(public activeModal: NgbActiveModal) {}

  elegirArchivo(event: Event): void {
    this.error = '';
    this.recorte = null;
    this.transform = { ...AJUSTE_INICIAL };
    this.inclinacion = 0;
    this.archivo = (event.target as HTMLInputElement).files?.[0];
  }

  recortar(event: ImageCroppedEvent): void {
    this.recorte = event.blob ?? null;
  }

  /** Gira la foto 90° (1 a la derecha, -1 a la izquierda) sin mover lo que está en el centro del recuadro. */
  girar(sentido: 1 | -1): void {
    const { rotate = 0, translateH = 0, translateV = 0 } = this.transform;
    this.transform = {
      ...this.transform,
      rotate: rotate + sentido * 90,
      translateH: -sentido * translateV,
      translateV: sentido * translateH
    };
  }

  /** El arrastre crece con la foto para que no se corra lo que se estaba viendo. */
  escalar(escala: number): void {
    const factor = escala / (this.transform.scale ?? 1);
    this.transform = {
      ...this.transform,
      scale: escala,
      translateH: (this.transform.translateH ?? 0) * factor,
      translateV: (this.transform.translateV ?? 0) * factor
    };
  }

  inclinar(grados: number): void {
    this.transform = { ...this.transform, rotate: (this.transform.rotate ?? 0) - this.inclinacion + grados };
    this.inclinacion = grados;
  }

  restablecer(): void {
    this.inclinacion = 0;
    this.transform = { ...AJUSTE_INICIAL };
    this.recortador?.resetCropperPosition();
  }

  falloAlAbrir(): void {
    this.recorte = null;
    this.archivo = undefined;
    this.error = 'No se pudo abrir la imagen. Use una foto JPG o PNG.';
  }

  async guardar(): Promise<void> {
    if (!this.recorte || this.guardando) {
      return;
    }
    this.guardando = true;
    try {
      this.activeModal.close(await this.aJpeg(this.recorte));
    } catch {
      this.falloAlAbrir();
    } finally {
      this.guardando = false;
    }
  }

  /** Redibuja el recorte a la medida exacta: el redondeo del recortador puede dejarlo un píxel distinto. */
  private async aJpeg(recorte: Blob): Promise<Blob> {
    const imagen = await createImageBitmap(recorte);
    const lienzo = document.createElement('canvas');
    lienzo.width = ANCHO;
    lienzo.height = ALTO;
    const ctx = lienzo.getContext('2d')!;
    ctx.fillStyle = '#fff'; // fondo para las PNG con transparencia
    ctx.fillRect(0, 0, ANCHO, ALTO);
    ctx.drawImage(imagen, 0, 0, ANCHO, ALTO);
    imagen.close();
    return new Promise((resolve, reject) =>
      lienzo.toBlob(b => b ? resolve(b) : reject(new Error('sin imagen')), 'image/jpeg', CALIDAD_JPEG));
  }
}
