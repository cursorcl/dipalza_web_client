/** Venta cerrada de un cliente. `fecha` llega como 'YYYY-MM-DD'. */
export interface VentaClienteMes {
  id: number;
  fecha: string;
  monto: number;
}

export interface ClienteMes {
  codigo: string;
  rut: string;
  /** Puede llegar null si el cliente no está en la tabla de clientes y no hay código. */
  razon: string | null;
  cantidadVentas: number;
  total: number;
  ventas: VentaClienteMes[];
}

export interface VendedorMes {
  codigoVendedor: string;
  tipoVendedor: string;
  /** El servidor lo entrega como '' si no hay nombre; se tolera null por defensa. */
  nombreVendedor: string | null;
  cantidadClientes: number;
  cantidadVentas: number;
  total: number;
  clientes: ClienteMes[];
}

export interface ReporteClientesMes {
  mes: string;
  cantidadClientes: number;
  cantidadVentas: number;
  total: number;
  vendedores: VendedorMes[];
}

/** Un mes ('YYYY-MM') de un vendedor: `cartera` es null si no hubo foto semanal en ese mes. */
export interface PuntoMensual {
  mes: string;
  cartera: number | null;
  atendidos: number;
}

/** Evolución mensual de un vendedor (identificado por código), con un punto por mes del rango. */
export interface SerieMensualVendedor {
  codigoVendedor: string;
  tipoVendedor: string | null;
  nombreVendedor: string | null;
  puntos: PuntoMensual[];
}
