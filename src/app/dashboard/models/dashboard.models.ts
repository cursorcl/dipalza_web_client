/** Indicadores del mes ('YYYY-MM'). `meta` y `avance` son null si no hay metas cargadas. */
export interface DashboardMes {
  mes: string;
  meta: number | null;
  vendido: number;
  avance: number | null;
  facturasEmitidas: number;
  clientesAtendidos: number;
}
