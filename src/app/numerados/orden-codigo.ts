import { SortPropDir } from '@swimlane/ngx-datatable';

/** Las listas de productos parten ordenadas por código; el usuario puede cambiarlo desde los encabezados. */
export const ORDEN_POR_CODIGO: SortPropDir[] = [{ prop: 'codigoProducto', dir: 'asc' }];

/**
 * Orden natural: los tramos numéricos se comparan como números y las letras alfabéticamente,
 * así el orden es consistente aunque haya códigos con letras (1A < 9 < 10 < A9 < A10).
 */
export const compararCodigos = (a: string | null, b: string | null): number =>
  (a ?? '').localeCompare(b ?? '', 'es', { numeric: true, sensitivity: 'base' });
