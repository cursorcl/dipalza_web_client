/** Venta cerrada de un cliente. `fecha` llega como 'YYYY-MM-DD'. */
export interface VentaClienteMes {
  id: number;
  fecha: string;
  monto: number;
}

export interface ClienteMes {
  codigo: string;
  rut: string;
  razon: string;
  cantidadVentas: number;
  total: number;
  ventas: VentaClienteMes[];
}

export interface VendedorMes {
  codigoVendedor: string;
  tipoVendedor: string;
  nombreVendedor: string;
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

/** Punto semanal: `semana` es el lunes; `cartera` es null si no hay foto de esa semana. */
export interface PuntoSemanal {
  semana: string;
  cartera: number | null;
  atendidos: number;
}
