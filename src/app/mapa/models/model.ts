export interface PosicionDTO {
    vendedorId: string;
    vendedorCodigo: string;
    vendedorNombre: string;
    fechaHora: string;
    latitud: number;
    longitud: number;
}

export interface HistorialPosicionDTO {
    id: number;
    vendedorId: string;
    vendedorCodigo: string;
    vendedorNombre: string;
    fechaHora: string;
    latitud: number;
    longitud: number;
}

export interface VendedorId {
  codigo: string;
  tipo: string;
}
export interface PositionFilter {
    vendedorIds?: VendedorId[];      // List<String>
    desde?: Date | string;       // LocalDateTime
    hasta?: Date | string;       // LocalDateTime
    dia?: Date | string;         // LocalDate
}

export interface VendedorListItem {
  vendedorId: string;
  vendedorCodigo: string;
  vendedorNombre: string;
  color: string;
  fechaHora: string;
  tiempoRelativo: string;
  online: boolean;
}

export interface VendedorDTO {
  codigo: string;
  tipo: string;
  nombre: string;
  // false = vendedor inactivo; lo trae GET /vendedores.
  activo?: boolean;
  // Color del pin elegido en Usuarios (#rrggbb); null = automático. Lo trae GET /vendedores.
  color?: string | null;
}

export interface HistorialResumenDiaDTO {
  dia: string;
  cantidadPuntos: number;
  horaInicio: string;
  horaFin: string;
}

export interface ParadaVendedorDTO {
  id: number;
  vendedorId: string;
  vendedorCodigo: string;
  vendedorNombre: string;
  latitud: number;
  longitud: number;
  calle: string | null;
  horaInicio: string;
  horaFin: string | null;
  enCurso: boolean;
}

/** Aviso del server (WebSocket) de que una venta quedó finalizada. */
export interface VentaPosicionEventoDTO {
    codigoVendedor: string;
    tipoVendedor: string;
    fecha: string;
    ventaId: number;
}

/** Venta finalizada de un vendedor en un día (vista Ventas del mapa). */
export interface VentaPosicionDTO {
    numero: number;
    ventaId: number;
    nombreCliente: string;
    inicioHora: string | null;
    finHora: string;
    finLat: number | null;
    finLon: number | null;
    tiempoTotalMinutos: number | null;
    reaperturas: number;
    total: number;
    distanciaClienteMetros: number | null;
    lejosDelCliente: boolean | null;
}

export interface ClientePosicionDTO {
    rut: string;
    codigo: string;
    razon: string | null;
    direccion: string | null;
    latitud: number;
    longitud: number;
    precisionM: number | null;
    /** ISO sin zona, hora de Chile (p. ej. "2026-12-05T09:59:00"). */
    registradaEn: string;
    codigoVendedorRegistro: string;
    tipoVendedorRegistro: string;
    /** Vendedor asignado al cliente (cliente.codigo_vendedor); null con un server anterior. */
    codigoVendedorCliente?: string | null;
}

export interface ClientesPosicionesDTO {
    totalClientes: number;
    posiciones: ClientePosicionDTO[];
}

// GET /api/territorio: clientes activos por comuna, vendedor y ruta (capa Territorio).
export interface RutaClientesDTO {
    codigo: string | null;
    descripcion: string | null;
    clientes: number;
}

export interface RepartoVendedorDTO {
    codigoVendedor: string | null;
    clientes: number;
    rutas: RutaClientesDTO[];
}

export interface ComunaTerritorioDTO {
    comuna: string;
    clientes: number;
    reparto: RepartoVendedorDTO[];
}

export interface SinComunaDTO {
    clientes: number;
    ciudades: { ciudad: string; clientes: number }[];
}

export interface TerritorioDTO {
    comunas: ComunaTerritorioDTO[];
    sinComuna: SinComunaDTO;
}
