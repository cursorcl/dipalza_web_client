import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'environments/environment';
import { Numerado, NumeradoPayload, NumeradoResumen, Producto, ProductoElegibleNumerado, QuitarNumeradoPreview, Venta, VentaDetalle, VentaFacturaResumen, FacturacionResponse, LoteFacturacionDetalle, LoteFacturacionResumen, PageResponse, FaltantesPorFechaDTO, HojaRutaDTO } from './models/model';
import { Observable } from 'rxjs';
import { FiltroVentas } from './models/other-models';

@Injectable({
  providedIn: 'root'
})
export class VentasService {

  private urlVentaFecha = `${environment.apiUrl}/ventas/fecha?fecha=`;
  private urlVenta = `${environment.apiUrl}/ventas`;
  private urlVentaDetalle = `${environment.apiUrl}/ventadetalle`;
  private urlFacturar = `${environment.apiUrl}/facturacion`;
  private urlNumeradosByProdcut = `${environment.apiUrl}/numerados/byProduct`;
  private urlSiguienteNumero = `${environment.apiUrl}/numerados/siguiente-numero`;
  private urlNumeradosResumen = `${environment.apiUrl}/numerados/resumen`;
  private urlNumerados = `${environment.apiUrl}/numerados`;
  private urlProductos = `${environment.apiUrl}/productos`;
  private urlProductosElegibles = `${environment.apiUrl}/numerados/productos-elegibles`;
  private urlLotesFacturacion = `${environment.apiUrl}/facturacion/lotes`;
  constructor(private httpClient: HttpClient) { }



  // Método para obtener ventas por una fecha dada, la que debe venir en formato 'YYYY-MM-DD'
  obtainSalesByDate(date: string): Observable<Venta[]> {
    const url = `${this.urlVentaFecha}${date}`;
    return this.httpClient.get<Venta[]>(url);
  }

  // Método para obtener ventas con filtros dinámicos, los filtros se pasan como un objeto con claves y valores
  // Ejemplo de uso: obtainSales({ fecha: '2024-06-01', cliente: '12' })
  obtainSales(filtros: FiltroVentas): Observable<Venta[]> {
    let params = new HttpParams();
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        if (Array.isArray(value) && value.length > 0) {
          // Importante: Para listas, se hace append por cada elemento
          value.forEach(item => {
            params = params.append(key, item.toString());
          });
        } else {
          params = params.set(key, value.toString());
        }
      }
    });
    return this.httpClient.get<Venta[]>(this.urlVenta, { params });
  }

  // Igual que obtainSales, pero una fila por factura en vez de una por venta
  obtainSalesFacturas(filtros: FiltroVentas): Observable<VentaFacturaResumen[]> {
    let params = new HttpParams();
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        if (Array.isArray(value) && value.length > 0) {
          value.forEach(item => {
            params = params.append(key, item.toString());
          });
        } else {
          params = params.set(key, value.toString());
        }
      }
    });
    return this.httpClient.get<VentaFacturaResumen[]>(`${this.urlVenta}/facturas`, { params });
  }

  obtainDetailBySaleId(saleId: number): Observable<VentaDetalle[]> {
    const url = `${this.urlVentaDetalle}/${saleId}`;
    return this.httpClient.get<VentaDetalle[]>(url);
  }

  // Pantalla "Faltantes": sin fecha, el backend resuelve la última fecha real con faltantes.
  obtenerFaltantes(fecha?: string): Observable<FaltantesPorFechaDTO> {
    let params = new HttpParams();
    if (fecha) {
      params = params.set('fecha', fecha);
    }
    return this.httpClient.get<FaltantesPorFechaDTO>(`${this.urlVenta}/faltantes`, { params });
  }


  facture(ventaIds: number[]): Observable<FacturacionResponse> {
    return this.httpClient.post<FacturacionResponse>(this.urlFacturar, { ventaIds });
  }

  obtenerEstadoConexionMastersoft(): Observable<{ disponible: boolean }> {
    return this.httpClient.get<{ disponible: boolean }>(`${this.urlFacturar}/estado-conexion-mastersoft`);
  }

  // Reporte "Hoja de Ruta": productos numerados vendidos ese día, agrupados por ruta de
  // reparto y producto, para mostrar en pantalla antes de descargar.
  obtenerHojaRuta(fecha: string): Observable<HojaRutaDTO> {
    const params = new HttpParams().set('fecha', fecha);
    return this.httpClient.get<HojaRutaDTO>(`${this.urlVenta}/hoja-ruta/datos`, { params });
  }

  // El backend arma el archivo completo (xlsx o pdf) y lo entrega como descarga.
  descargarHojaRuta(fecha: string, formato: 'xlsx' | 'pdf'): Observable<Blob> {
    const params = new HttpParams().set('fecha', fecha).set('formato', formato);
    return this.httpClient.get(`${this.urlVenta}/hoja-ruta`, { params, responseType: 'blob' });
  }

  obtenerLotesFacturacion(page: number = 0, size: number = 20): Observable<PageResponse<LoteFacturacionResumen>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.httpClient.get<PageResponse<LoteFacturacionResumen>>(this.urlLotesFacturacion, { params });
  }

  obtenerLoteFacturacionDetalle(id: number): Observable<LoteFacturacionDetalle> {
    return this.httpClient.get<LoteFacturacionDetalle>(`${this.urlLotesFacturacion}/${id}`);
  }

  obtainNumerados(codigoProducto: string): Observable<Numerado[]> {
    const params = new HttpParams().set('codigoProducto', codigoProducto);
    const url = `${this.urlNumeradosByProdcut}`;
    return this.httpClient.get<Numerado[]>(url, { params });
  }

  /** Número que sigue para una pieza nueva del producto: el mismo que el server le manda a la balanza. */
  obtainSiguienteNumero(codigoProducto: string): Observable<number> {
    const params = new HttpParams().set('codigoProducto', codigoProducto);
    return this.httpClient.get<number>(this.urlSiguienteNumero, { params });
  }

  obtainNumeradosResumen(): Observable<NumeradoResumen[]> {
    const url = `${this.urlNumeradosResumen}`;
    return this.httpClient.get<NumeradoResumen[]>(url);
  }

  crearNumerado(payload: NumeradoPayload): Observable<Numerado> {
    return this.httpClient.post<Numerado>(this.urlNumerados, payload);
  }

  actualizarNumerado(payload: NumeradoPayload): Observable<Numerado> {
    return this.httpClient.put<Numerado>(this.urlNumerados, payload);
  }

  eliminarNumerado(id: number): Observable<void> {
    return this.httpClient.delete<void>(this.urlNumerados, { body: { id } });
  }

  obtainProductos(): Observable<Producto[]> {
    return this.httpClient.get<Producto[]>(this.urlProductos);
  }

  obtainProductosElegiblesNumerado(): Observable<ProductoElegibleNumerado[]> {
    return this.httpClient.get<ProductoElegibleNumerado[]>(this.urlProductosElegibles);
  }

  agregarProductoElegibleNumerado(articulo: string): Observable<void> {
    return this.httpClient.put<void>(`${this.urlProductosElegibles}/${articulo}`, {});
  }

  previewQuitarProductoNumerado(articulo: string): Observable<QuitarNumeradoPreview> {
    return this.httpClient.get<QuitarNumeradoPreview>(`${this.urlProductosElegibles}/${articulo}/quitar-preview`);
  }

  quitarProductoElegibleNumerado(articulo: string, descontarStock: boolean): Observable<void> {
    return this.httpClient.delete<void>(`${this.urlProductosElegibles}/${articulo}`,
      { params: { descontarStock: String(descontarStock) } });
  }

  obtainFotoProducto(articulo: string): Observable<Blob> {
    return this.httpClient.get(`${this.urlProductos}/${articulo}/foto`, { responseType: 'blob' });
  }

  guardarFotoProducto(articulo: string, foto: Blob): Observable<{ sha256: string }> {
    return this.httpClient.put<{ sha256: string }>(`${this.urlProductos}/${articulo}/foto`, foto,
      { headers: { 'Content-Type': 'image/jpeg' } });
  }

  borrarFotoProducto(articulo: string): Observable<void> {
    return this.httpClient.delete<void>(`${this.urlProductos}/${articulo}/foto`);
  }
}
