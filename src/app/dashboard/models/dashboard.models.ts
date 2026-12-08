/** Indicadores del mes ('YYYY-MM'). `meta` y `avance` son null si no hay metas cargadas. */
export interface DashboardMes {
  mes: string;
  meta: number | null;
  vendido: number;
  avance: number | null;
  facturasEmitidas: number;
  clientesAtendidos: number;
  /** Neto pedido que no se despachó por faltantes de stock. */
  ventaPerdida: number;
  /** % del neto pedido que se despachó; null si no hubo pedidos en el mes. */
  cumplimiento: number | null;
  lineasConFaltante: number;
}
