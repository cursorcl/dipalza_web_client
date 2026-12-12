export interface Venta {
    id: number;
    fecha: string;
    rutCliente: string;
    codigoCliente: string;
    nombreCliente: string;
    codigoVendedor: string;
    nombreVendedor: string;
    codigoRuta: string;
    nombreRuta: string;
    codigoCondicionVenta: string;
    nombreCondicionVenta: string;
    totalDescuento: number;
    totalIla: number;
    totalIva: number;
    totalNeto: number;
    total: number;
    estadoVenta: string;
    // Hora (de Chile) en que el vendedor marcó la venta como lista para facturar;
    // null en ventas marcadas antes de que el server registrara este dato.
    fechaHoraLista: string | null;
    detalles: VentaDetalle[];
}

// Una fila por factura: una venta facturada en más de una página de
// Mastersoft aparece como varias filas, cada una con los totales de solo
// esa página (no los de toda la venta).
export interface VentaFacturaResumen {
    ventaId: number;
    identificador: string;
    nroFactura: string;
    fecha: string;
    rutCliente: string;
    nombreCliente: string;
    codigoVendedor: string;
    nombreVendedor: string;
    nombreRuta: string;
    nombreCondicionVenta: string;
    totalDescuento: number;
    totalIla: number;
    totalIva: number;
    totalNeto: number;
    total: number;
}
export interface VentaDetalle {
    id: number;
    ventaId: number;
    idProducto: number;
    nombreProducto: string;
    cantidad: number;
    precioUnitario: number;
    porcentajeDescuento: number;
    porcentajeIva: number;
    porcentajeIla: number;
    totalDescuento: number;
    totalIla: number;
    totalIva: number;
    totalLinea: number;
    unidad: string;
    piezas: number;
    piezasDetalle: VentaDetallePieza[];
    nroFactura: string | null;
    identificador: string | null;
}



export interface VentaDetallePieza {
    id: number;
    peso: number;
    detalleVentaId: number;
    inventarioId: number;
    numero: number;
    creadoEn: string;
}

export interface NumeracionResultado {
    cantidadPiezasAsignadas: number,
    cantidadPiezasFaltantes: number,
    numerosPiezasAsignadas: string[],
    pesoRealDeVenta: number
}
export interface VentaItemResultado {
    codigoProducto: string,
    nroLinea: number,
    precioVentaNeto: number,
    valorTotalVentaNeta: number,
    cantidadAsignada: number,
    cantidadFaltante: number,
    valorTotalIva: number,
    valorTotalIla: number,
    valorTotalDescuento: number,
    numeracion: NumeracionResultado | null,
    error: string | null,
    identificador: string | null,
    ventaDetalleId: number | null,
    stockAntes: number | null,
    stockDespues: number | null
}

export interface FacturaGenerada {
    identificador: string;
    nroFactura: string;
}

// Línea que no se pudo facturar por falta de stock (o de piezas numeradas disponibles).
export interface VentaItemFaltante {
    codigoProducto: string;
    nombreProducto: string;
    cantidadSolicitada: number;
    motivo: string;
}

export interface VentaFacturaResultado {
    factura: string,
    fecha: string,
    total: number,
    items: VentaItemResultado[] | null,
    mensaje: string,
    facturas: FacturaGenerada[],
    ventaId: number | null,
    codigoVendedor: string | null,
    tipoVendedor: string | null,
    nombreVendedor: string | null,
    rutCliente: string | null,
    codigoCliente: string | null,
    nombreCliente: string | null,
    faltantes: VentaItemFaltante[]
}

// Una factura real (página) generada en una corrida de facturación, con sus items.
export interface FacturaResultadoDTO {
    identificador: string;
    nroFactura: string;
    fecha: string;
    totalNeto: number;
    totalIva: number;
    totalIla: number;
    total: number;
    items: VentaItemResultado[];
}

// Facturas y faltantes de un cliente dentro de una corrida de facturación, fusionando
// todas las ventas de ese cliente procesadas en el mismo lote.
export interface ClienteResultadoDTO {
    rutCliente: string | null;
    codigoCliente: string | null;
    nombreCliente: string | null;
    facturas: FacturaResultadoDTO[];
    faltantes: VentaItemFaltante[];
}

// Clientes de un vendedor dentro de una corrida de facturación.
export interface VendedorResultadoDTO {
    codigoVendedor: string | null;
    tipoVendedor: string | null;
    nombreVendedor: string | null;
    clientes: ClienteResultadoDTO[];
}


export interface Numerado {
    id: number;
    codigoProducto: string;
    nombreProducto: string;
    numero: number;
    peso: number;
    estado: string;
    creadoEn: string;
    actualizadoEn: string;
}

export interface NumeradoPayload {
    id?: number;
    codigoProducto: string;
    numero: number;
    peso: number;
    estado?: string;
}

export interface NumeradoResumen {
    codigoProducto: string;
    nombreProducto: string;
    peso: number;
    piezas: number;
}


export interface Producto {
    articulo: string;
    descripcion: string;
    ventaNeto: number;
    porcIla: number;
    porcCarne: number;
    unidad: string;
    stock: number;
    numbered: Boolean;
    codigoila: string;
    lastUpdate: string;
    pieces: number;
    stockVentas: number;
    piezasVentas: number;
    costo: number;
    numerados?: Numerado[];
}

export interface ProductoElegibleNumerado {
    codigoProducto: string;
    nombreProducto: string;
    stock: number;
    piezas: number;
    /** sha256 de su foto, o null si no tiene. */
    fotoSha256: string | null;
}

/** Diferencia entre los productos numerados y lo que tiene la balanza. */
export interface CambioBalanza {
    articulo: string;
    nombre: string;
    tipo: 'AGREGAR' | 'QUITAR' | 'NOMBRE' | 'FOTO';
}

export type EstadoCarga = 'ENTREGADA' | 'CARGADA' | 'ERROR' | 'SIN_CONFIRMACION';

export interface UltimaCarga {
    id: number;
    estado: EstadoCarga;
    solicitadoPor: string;
    solicitadoEn: string;
    terminadoEn: string | null;
    error: string | null;
}

export interface PendientesBalanza {
    cambios: CambioBalanza[];
    noCargables: { articulo: string; nombre: string; motivo: string }[];
    ultimaCarga: UltimaCarga | null;
    /** Si consultó en los últimos 3 minutos. Los cambios viajan solos en cada consulta. */
    conectada: boolean;
    ultimaConsulta: string | null;
}

/** Venta aún no facturada que impide quitar un producto de la lista de numerados. */
export interface VentaPendienteNumerado {
    idVenta: number;
    fecha: string;
    estado: 'OPENED' | 'FINISHED';
    codigoVendedor: string;
    nombreVendedor: string;
}

/** Lo que tiene un producto numerado al momento de quitarlo de la lista. */
export interface QuitarNumeradoPreview {
    codigoProducto: string;
    nombreProducto: string;
    piezas: number;
    pesoTotal: number;
    stockActual: number;
    ventasPendientes: VentaPendienteNumerado[];
}

export interface FacturacionResponse {
    resultados: VentaFacturaResultado[];
    loteId: number | null;
    porVendedor: VendedorResultadoDTO[];
}

// Pantalla "Faltantes" (menú permanente, no efímera): productos sin facturar por falta de
// stock en una fecha puntual, agrupados por factura.
// Cada línea solo llena su propia dimensión (cantidad o piezas), nunca las dos a la vez --
// la que no aplica llega en null.
// nroFactura: real si el faltante es parcial (esa misma línea sí se facturó por la parte
// asignada). null si es total (la línea nunca se facturó) o si ninguna línea de la venta llegó
// a facturarse.
export interface ItemFaltanteDTO {
    ventaDetalleId: number;
    ventaId: number;
    codigoProducto: string;
    nombreProducto: string;
    cantidadSolicitada: number;
    cantidadAsignada: number | null;
    cantidadFaltante: number | null;
    piezasSolicitadas: number | null;
    piezasAsignadas: number | null;
    piezasFaltantes: number | null;
    motivo: string | null;
    nroFactura: string | null;
}

// nroFactura es null solo cuando ninguna línea de ventaId se facturó -- en ese caso el grupo
// se identifica por ventaId en su lugar.
// nrosFactura: todas las facturas que generó la venta (de menor a mayor) -- la factura donde
// "debería estar" cada faltante, aunque un faltante total nunca quedó grabado en ella. Vacío solo
// si la venta no generó ninguna factura. nroFactura es el primero (compatibilidad).
export interface FacturaFaltantesDTO {
    nroFactura: string | null;
    nrosFactura?: string[];
    ventaId: number;
    rutCliente: string | null;
    codigoCliente: string | null;
    nombreCliente: string | null;
    codigoVendedor: string | null;
    tipoVendedor: string | null;
    nombreVendedor: string | null;
    items: ItemFaltanteDTO[];
}

export interface FaltantesPorFechaDTO {
    fecha: string | null;
    facturas: FacturaFaltantesDTO[];
}

// Reporte "Hoja de Ruta": productos numerados vendidos (ventas ya facturadas) en una fecha,
// agrupados por ruta de reparto y producto, con los números de pieza de cada uno.
export interface ItemHojaRutaDTO {
    codigoProducto: string;
    nombreProducto: string;
    numerosPiezas: string;
    cantidad: number;
    totalLinea: number;
}

export interface RutaHojaRutaDTO {
    codigoRuta: string;
    nombreRuta: string;
    items: ItemHojaRutaDTO[];
    totalCantidad: number;
    totalLinea: number;
}

export interface HojaRutaDTO {
    fecha: string;
    rutas: RutaHojaRutaDTO[];
}

export interface PageResponse<T> {
    content: T[];
    totalElements: number;
    totalPages: number;
    number: number;
    size: number;
}

export interface LoteFacturacionResumen {
    id: number;
    iniciadoEn: string;
    finalizadoEn: string | null;
    cantidadVentasProcesadas: number;
    cantidadVentasExitosas: number;
    cantidadVentasConError: number;
    auditoriaIncompleta: boolean;
    totalFacturado: number;
}

export interface ItemComparado {
    codigoProducto: string;
    nroLinea: number;
    precioVentaNetoEsperado: number;
    cantidadAsignadaEsperada: number;
    valorTotalVentaNetaEsperado: number;
    valorTotalIvaEsperado: number;
    valorTotalIlaEsperado: number;
    valorTotalDescuentoEsperado: number;
    error: string | null;
    precioVentaReal: number | null;
    totalLineaReal: number | null;
    precioCostoReal: number | null;
    numerosAsignados: string[];
    cantidadReal: number | null;
    esNumerado: boolean;
    stockAntes: number | null;
    stockDespues: number | null;
}

export interface FacturaAuditoria {
    identificador: string;
    nroFactura: string;
    items: ItemComparado[];
}

export interface VentaAuditoria {
    ventaId: number;
    exitosa: boolean;
    mensaje: string;
    facturas: FacturaAuditoria[];
    rutCliente: string;
    nombreCliente: string;
    codigoVendedor: string;
    nombreVendedor: string;
}

export interface StockProducto {
    articulo: string;
    stockAntes: number;
    stockDespues: number | null;
    totalFacturado: number;
}

export interface LoteFacturacionDetalle {
    id: number;
    iniciadoEn: string;
    finalizadoEn: string | null;
    auditoriaIncompleta: boolean;
    ventas: VentaAuditoria[];
    stock: StockProducto[];
}