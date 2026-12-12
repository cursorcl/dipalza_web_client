import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { PendientesBalanza } from 'app/ventas/models/model';
import { BalanzaService } from '../balanza.service';

const ESPERA_MS = 5000;

/** Estado de la balanza: al día, con cambios en camino o sin responder. Los cambios le llegan solos. */
@Component({
  selector: 'app-carga-balanza',
  templateUrl: './carga-balanza.component.html'
})
export class CargaBalanzaComponent implements OnInit, OnDestroy {
  pendientes: PendientesBalanza | null = null;
  error = '';

  private consulta?: Subscription;
  private espera?: Subscription;

  constructor(private balanzaService: BalanzaService) {}

  ngOnInit(): void {
    this.refrescar();
  }

  ngOnDestroy(): void {
    this.detener();
  }

  get resumen(): string {
    const n = this.pendientes?.cambios.length ?? 0;
    if (n === 0) {
      return 'La balanza está al día';
    }
    const cambios = `${n} ${n === 1 ? 'cambio' : 'cambios'}`;
    return this.enCamino ? `${cambios} en camino a la balanza` : `${cambios} ${n === 1 ? 'pendiente' : 'pendientes'}`;
  }

  get enCamino(): boolean {
    return !!this.pendientes && this.pendientes.cambios.length > 0 && this.pendientes.conectada && !this.problema;
  }

  get actualizada(): string {
    const carga = this.pendientes?.ultimaCarga;
    return carga?.estado === 'CARGADA' && carga.terminadoEn ? `Actualizada ${this.momento(carga.terminadoEn, 'a las')}` : '';
  }

  /** Por qué no están llegando los cambios. */
  get problema(): string {
    const p = this.pendientes;
    if (!p) {
      return '';
    }
    if (!p.conectada) {
      const desde = p.ultimaConsulta ? `no responde desde ${this.momento(p.ultimaConsulta, 'las')}` : 'no se ha conectado';
      return `La balanza ${desde}. Revise que esté encendida y con red: se actualizará sola.`;
    }
    if (p.cambios.length > 0 && p.ultimaCarga?.estado === 'ERROR') {
      return `No se pudo actualizar la balanza: ${p.ultimaCarga.error ?? 'error desconocido'}. Se volverá a intentar en 10 minutos.`;
    }
    if (p.cambios.length > 0 && p.ultimaCarga?.estado === 'SIN_CONFIRMACION') {
      return 'La balanza recibió los cambios, pero no confirmó. Se volverá a intentar en 10 minutos.';
    }
    return '';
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

  private seguirEsperando(): void {
    if (this.pendientes && this.pendientes.cambios.length > 0) {
      this.espera = timer(ESPERA_MS).subscribe(() => this.refrescar());
    }
  }

  private detener(): void {
    this.consulta?.unsubscribe();
    this.espera?.unsubscribe();
  }

  /** "a las 15:04" si fue hoy; si no, "el 05-01-2026 a las 09:07". */
  private momento(iso: string, hoy: 'a las' | 'las'): string {
    const fecha = new Date(iso);
    const dos = (n: number) => String(n).padStart(2, '0');
    const hora = `${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
    return fecha.toDateString() === new Date().toDateString()
      ? `${hoy} ${hora}`
      : `el ${dos(fecha.getDate())}-${dos(fecha.getMonth() + 1)}-${fecha.getFullYear()} a las ${hora}`;
  }
}
