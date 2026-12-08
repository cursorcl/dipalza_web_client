import { formatDate, formatNumber } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, catchError, of, switchMap, tap } from 'rxjs';
import { formatearPesos } from 'app/metas/formato-metas';
import { DashboardService } from './dashboard.service';
import { DashboardMes } from './models/dashboard.models';

const LOCALE = 'es-CL';

/** Dashboard del dueño: vendido vs meta, facturas emitidas y clientes atendidos del mes. */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {

  /** Mes elegido, 'yyyy-MM'; no se permiten meses futuros. */
  mes = mesActual();
  readonly mesMaximo = mesActual();
  datos: DashboardMes | null = null;
  cargando = true;
  error: string | null = null;

  readonly formatearPesos = formatearPesos;

  private servicio = inject(DashboardService);
  private destroyRef = inject(DestroyRef);
  private carga$ = new Subject<void>();

  constructor() {
    this.carga$
      .pipe(
        tap(() => { this.cargando = true; this.error = null; }),
        switchMap(() => this.servicio.mes(this.mes).pipe(catchError(() => {
          this.error = 'No se pudo cargar el dashboard.';
          return of(null);
        }))),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(d => {
        this.datos = d;
        this.cargando = false;
      });
  }

  ngOnInit(): void {
    this.carga$.next();
  }

  alCambiarMes(): void {
    if (/^\d{4}-\d{2}$/.test(this.mes ?? '')) {
      this.carga$.next();
    }
  }

  /** "diciembre 2026". */
  get mesTexto(): string {
    const [anio, m] = (this.datos?.mes ?? this.mes).split('-').map(Number);
    return formatDate(new Date(anio, m - 1, 1), 'MMMM y', LOCALE);
  }

  /** Hay meta si está cargada y es mayor que 0 (mismo criterio que la pantalla de Metas). */
  tieneMeta(meta: number | null): meta is number {
    return meta !== null && meta > 0;
  }

  /** "78 %" o "112,5 %". */
  porcentaje(avance: number): string {
    return `${formatNumber(avance, LOCALE, '1.0-1')} %`;
  }

  /** Ancho de la barra: el avance limitado a 0..100. */
  anchoBarra(avance: number): number {
    return Math.min(100, Math.max(0, avance));
  }

  cantidad(n: number): string {
    return formatNumber(n, LOCALE, '1.0-0');
  }
}

function mesActual(): string {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
}
