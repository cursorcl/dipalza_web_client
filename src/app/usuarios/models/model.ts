export interface Usuario {
  id: number;
  username: string;
  email: string | null;
  codigoVendedor: string | null;
  tipoVendedor: string | null;
  nombreVendedor: string | null;
  enabled: boolean;
  locked: boolean;
  createdAt: string | null;
  // Nombre para mostrar; opcional (los vendedores muestran nombreVendedor).
  nombre: string | null;
  // Color del pin del vendedor en el mapa (#rrggbb); null = automático.
  colorVendedor: string | null;
}

export interface CrearUsuarioPayload {
  username: string;
  email?: string;
  codigoVendedor?: string;
  tipoVendedor?: string;
  password: string;
  nombre?: string;
  // Ausente = sin cambios; '' = quitar el color (automático).
  colorVendedor?: string;
}

export interface CrearUsuarioResult {
  usuario: Usuario;
  correoEnviado: boolean;
}

export interface ActualizarUsuarioPayload {
  email?: string;
  codigoVendedor?: string;
  tipoVendedor?: string;
  enabled: boolean;
  locked: boolean;
  nombre?: string;
  // Ausente = sin cambios; '' = quitar el color (automático).
  colorVendedor?: string;
}

/** Vendedor activo con color asignado, para avisar de colores repetidos. */
export interface VendedorColorDTO {
  codigo: string;
  tipo: string;
  nombre: string;
  color: string;
}
