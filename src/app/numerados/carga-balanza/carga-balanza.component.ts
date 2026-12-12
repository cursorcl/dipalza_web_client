import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import Swal from 'sweetalert2';
import { CambioBalanza, PendientesBalanza, UltimaCarga } from 'app/ventas/models/model';
import { BalanzaService } from '../balanza.service';

const ESPERA_MS = 5000;

/** Aviso de lo que falta cargar en la balanza, botón para pedir la carga y cómo terminó la última. */
@Component({
  selector: 'app-carga-balanza',
  templateUrl: './carga-balanza.component.html'
})
export class CargaBalanzaComponent implements OnInit, OnDestroy {
  pendientes: PendientesBalanza | null = null;
  error = '';
  aviso = '';
  /** Desde que se abre la confirmación hasta que responde el servidor (evita doble envío). */
  solicitando = false;

  private consulta?: Subscription;
  private espera?: Subscription;

  constructor(private balanzaService: BalanzaService) {}

  ngOnInit(): void {
    this.refrescar();
  }

  ngOnDestroy(): void {
    this.detener();
  }

  get enCurso(): boolean {
    const estado = this.pendientes?.ultimaCarga?.estado;
    return estado === 'SOLICITADA' || estado === 'ENTREGADA';
  }

  get resumen(): string {
    const n = this.pendientes?.cambios.length ?? 0;
    return n === 0 ? 'La balanza está al día' : `${n} ${n === 1 ? 'cambio' : 'cambios'} sin cargar en la balanza`;
  }

  get ultimoResultado(): { texto: string; clase: string } | null {
    const carga = this.pendientes?.ultimaCarga;
    switch (carga?.estado) {
      case 'CARGADA':
        return { texto: this.cargadoEn(carga), clase: 'text-success' };
      case 'ERROR':
        return { texto: `No se pudo cargar: ${carga.error ?? 'error desconocido'}`, clase: 'text-danger' };
      case 'VENCIDA':
        return {
          texto: 'La balanza no respondió. Revise que esté encendida y con red, y vuelva a intentarlo.',
          clase: 'text-danger'
        };
      case 'SIN_CONFIRMACION':
        return { texto: 'La balanza recibió la carga, pero no confirmó. Revise su pantalla.', clase: 'text-danger' };
      default:
        return null;
    }
  }

  refrescar(): void {
    this.detener();
    this.consulta = this.balanzaService.obtenerPendientes().subscribe({
      next: (pendientes) => {
        this.pendientes = pendientes;
        this.error = '';
        this.seguirEsperando();
      },
      error: () => {
        this.error = 'No se pudo consultar el estado de la balanza.';
        this.seguirEsperando();
      }
    });
  }

  cargar(): void {
    if (!this.pendientes || this.solicitando || this.enCurso) {
      return;
    }
    const { cambios, huella } = this.pendientes;
    this.solicitando = true;
    this.aviso = '';
    Swal.fire({
      title: 'Cargar en la balanza',
      html: this.htmlConfirmacion(cambios),
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Cargar',
      cancelButtonText: 'Cancelar'
    }).then(r => r.isConfirmed ? this.solicitar(huella) : this.solicitando = false);
  }

  private solicitar(huella: string): void {
    this.balanzaService.solicitarCarga(huella).subscribe({
      next: () => {
        this.solicitando = false;
        this.refrescar();
      },
      error: (err: HttpErrorResponse) => {
        this.solicitando = false;
        this.aviso = err.error?.message ?? 'No se pudo solicitar la carga.';
        this.refrescar();
      }
    });
  }

  private seguirEsperando(): void {
    if (this.enCurso) {
      this.espera = timer(ESPERA_MS).subscribe(() => this.refrescar());
    }
  }

  private detener(): void {
    this.consulta?.unsubscribe();
    this.espera?.unsubscribe();
  }

  private htmlConfirmacion(cambios: CambioBalanza[]): string {
    const grupos: [CambioBalanza['tipo'], string][] = [
      ['AGREGAR', 'Se agregan'], ['QUITAR', 'Se quitan'], ['NOMBRE', 'Cambian de nombre'], ['FOTO', 'Cambian de foto']
    ];
    const listas = grupos.map(([tipo, titulo]) => {
      const delTipo = cambios.filter(c => c.tipo === tipo);
      const items = delTipo.map(c => `<li>${this.escapar(c.articulo)} - ${this.escapar(c.nombre)}</li>`).join('');
      return delTipo.length ? `<p class="mb-1 text-start"><b>${titulo} (${delTipo.length})</b></p><ul class="text-start">${items}</ul>` : '';
    }).join('');
    return `<div style="max-height: 40vh; overflow-y: auto">${listas}</div>`
      + '<p class="mt-2">La balanza no se podrá usar por unos 15 segundos. Avise a quien esté pesando.</p>';
  }

  private cargadoEn(carga: UltimaCarga): string {
    if (!carga.terminadoEn) {
      return 'Cargado';
    }
    const fecha = new Date(carga.terminadoEn);
    const dos = (n: number) => String(n).padStart(2, '0');
    const hora = `${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
    return fecha.toDateString() === new Date().toDateString()
      ? `Cargado a las ${hora}`
      : `Cargado el ${dos(fecha.getDate())}-${dos(fecha.getMonth() + 1)}-${fecha.getFullYear()} a las ${hora}`;
  }

  private escapar(texto: string | null | undefined): string {
    return (texto ?? '').replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
  }
}
