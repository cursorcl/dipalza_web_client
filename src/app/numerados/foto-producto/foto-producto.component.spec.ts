import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ImageCroppedEvent } from 'ngx-image-cropper';

import { FotoProductoComponent } from './foto-producto.component';

describe('FotoProductoComponent', () => {
  let component: FotoProductoComponent;
  let fixture: ComponentFixture<FotoProductoComponent>;
  let modal: jasmine.SpyObj<NgbActiveModal>;

  /** Imagen de una sola tinta, como la que entrega el recortador. */
  const imagen = (ancho: number, alto: number, color = '#d71413'): Promise<Blob> => {
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext('2d')!;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, ancho, alto);
    return new Promise(resolve => lienzo.toBlob(b => resolve(b!), 'image/png'));
  };
  const elegir = (archivo: File) =>
    component.elegirArchivo({ target: { files: [archivo], value: '' } } as unknown as Event);
  const boton = (): HTMLButtonElement => fixture.nativeElement.querySelector('.btn-primary');

  beforeEach(async () => {
    modal = jasmine.createSpyObj('NgbActiveModal', ['close', 'dismiss']);
    await TestBed.configureTestingModule({
      imports: [FotoProductoComponent],
      providers: [{ provide: NgbActiveModal, useValue: modal }]
    }).compileComponents();
    fixture = TestBed.createComponent(FotoProductoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('sin recorte no se puede guardar', () => {
    expect(boton().disabled).toBeTrue();
  });

  it('entrega siempre un JPEG de 418x228, aunque el recorte venga un píxel distinto', async () => {
    component.recortar({ blob: await imagen(418, 227) } as ImageCroppedEvent);
    fixture.detectChanges();
    expect(boton().disabled).toBeFalse();

    await component.guardar();

    const foto = modal.close.calls.mostRecent().args[0] as Blob;
    expect(foto.type).toBe('image/jpeg');
    const mapa = await createImageBitmap(foto);
    expect([mapa.width, mapa.height]).toEqual([418, 228]);
    expect(foto.size).toBeLessThan(100 * 1024);
  });

  it('una imagen que el navegador no puede abrir (HEIC) muestra qué formato usar', () => {
    elegir(new File(['x'], 'foto.heic', { type: 'image/heic' }));
    component.falloAlAbrir();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No se pudo abrir la imagen. Use una foto JPG o PNG.');
    expect(boton().disabled).toBeTrue();
  });

  it('elegir otro archivo borra el error y el recorte anteriores', async () => {
    component.recortar({ blob: await imagen(418, 228) } as ImageCroppedEvent);
    component.falloAlAbrir();
    const archivo = new File([await imagen(500, 300)], 'b.png', { type: 'image/png' });

    elegir(archivo);

    expect(component.error).toBe('');
    expect(component.recorte).toBeNull();
    expect(component.archivo).toBe(archivo);
  });

  describe('girar y escalar', () => {
    const buscar = <T extends HTMLElement>(selector: string): T => fixture.nativeElement.querySelector(selector);
    const mover = (selector: string, valor: string) => {
      const control = buscar<HTMLInputElement>(selector);
      control.value = valor;
      control.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    /** Espera el próximo recorte que cumpla la condición. */
    const esperar = async (condicion: () => boolean) => {
      for (let i = 0; i < 100 && !condicion(); i++) {
        await new Promise(r => setTimeout(r, 30));
        fixture.detectChanges();
      }
      expect(condicion()).withContext('el recortador no respondió').toBeTrue();
    };
    const pixel = async (x: number, y: number): Promise<number[]> => {
      const mapa = await createImageBitmap(component.recorte!);
      const lienzo = document.createElement('canvas');
      lienzo.width = mapa.width;
      lienzo.height = mapa.height;
      const ctx = lienzo.getContext('2d')!;
      ctx.drawImage(mapa, 0, 0);
      return Array.from(ctx.getImageData(Math.floor(x * mapa.width), Math.floor(y * mapa.height), 1, 1).data);
    };
    /** Mitad izquierda roja, mitad derecha azul. */
    const abrirFoto = async () => {
      const lienzo = document.createElement('canvas');
      lienzo.width = 836;
      lienzo.height = 456;
      const ctx = lienzo.getContext('2d')!;
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(0, 0, 418, 456);
      ctx.fillStyle = '#0000ff';
      ctx.fillRect(418, 0, 418, 456);
      const blob = await new Promise<Blob>(r => lienzo.toBlob(b => r(b!), 'image/png'));
      elegir(new File([blob], 'a.png', { type: 'image/png' }));
      fixture.detectChanges();
      await esperar(() => !!component.recorte);
    };

    it('los controles aparecen solo cuando hay una foto', async () => {
      expect(buscar('#foto-zoom')).toBeNull();
      await abrirFoto();
      expect(buscar('#foto-zoom')).not.toBeNull();
      expect(buscar('#foto-angulo')).not.toBeNull();
    });

    const recuadro = (): number[] => {
      const r = buscar('.ngx-ic-cropper').getBoundingClientRect();
      return [Math.round(r.width), Math.round(r.height)];
    };

    it('girar a la derecha deja arriba lo que estaba a la izquierda', async () => {
      await abrirFoto();
      const antes = component.recorte;
      buscar<HTMLButtonElement>('#foto-girar-derecha').click();
      fixture.detectChanges();
      await esperar(() => component.recorte !== antes);

      expect(await pixel(0.5, 0.1)).toEqual([255, 0, 0, 255]);
      expect(await pixel(0.5, 0.9)).toEqual([0, 0, 255, 255]);
    });

    for (const [nombre, ancho, alto] of [['horizontal', 800, 600], ['vertical', 600, 800]] as const) {
      it(`girar una foto ${nombre} no cambia el recuadro`, async () => {
        elegir(new File([await imagen(ancho, alto)], 'a.png', { type: 'image/png' }));
        fixture.detectChanges();
        await esperar(() => !!component.recorte);
        const inicial = recuadro();
        expect(inicial[0] / inicial[1]).toBeCloseTo(418 / 228, 1);

        for (let i = 0; i < 4; i++) {
          const antes = component.recorte;
          buscar<HTMLButtonElement>('#foto-girar-derecha').click();
          fixture.detectChanges();
          await esperar(() => !!component.recorte && component.recorte !== antes);
          expect(recuadro()).toEqual(inicial);
        }
      });
    }

    it('girar conserva la inclinación, el tamaño y lo que estaba en el centro', () => {
      component.escalar(2);
      component.inclinar(5);
      component.transform = { ...component.transform, translateH: 20, translateV: -10 };
      component.girar(1);
      expect(component.transform).toEqual(jasmine.objectContaining({ scale: 2, rotate: 95, translateH: 10, translateV: 20 }));
      component.girar(-1);
      expect(component.transform).toEqual(jasmine.objectContaining({ scale: 2, rotate: 5, translateH: 20, translateV: -10 }));
    });

    it('alejar deja la foto completa con fondo blanco alrededor', async () => {
      await abrirFoto();
      const antes = component.recorte;
      mover('#foto-zoom', '0.5');
      await esperar(() => component.recorte !== antes);

      expect(await pixel(0.05, 0.5)).toEqual([255, 255, 255, 255]);
      expect(await pixel(0.4, 0.5)).toEqual([255, 0, 0, 255]);
    });

    it('enderezar inclina la foto los grados pedidos', async () => {
      await abrirFoto();
      const antes = component.recorte;
      mover('#foto-angulo', '10');
      await esperar(() => component.recorte !== antes);

      expect(component.transform.rotate).toBe(10);
      expect(await pixel(0.005, 0.01)).toEqual([255, 255, 255, 255]);
    });

    it('al acercar, la parte que se estaba viendo sigue en el centro', () => {
      component.transform = { ...component.transform, translateH: 20, translateV: -10 };
      component.escalar(2);
      expect(component.transform.translateH).toBe(40);
      expect(component.transform.translateV).toBe(-20);
    });

    it('restablecer y elegir otra foto vuelven al ajuste inicial', async () => {
      const inicial = { ...component.transform };
      for (const accion of [() => component.restablecer(), () => elegir(new File(['x'], 'b.png'))]) {
        component.escalar(2);
        component.inclinar(15);
        component.girar(1);
        accion();
        expect(component.transform).toEqual(inicial);
        expect(component.inclinacion).toBe(0);
      }
    });
  });
});
