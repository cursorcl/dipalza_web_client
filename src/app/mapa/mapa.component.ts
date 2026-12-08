import { AfterViewInit, Component, DestroyRef, ElementRef, inject, OnDestroy, signal, ViewChild } from '@angular/core';
import * as L from 'leaflet';
import { MapInitializerService } from './map-initializer.service';
import { ClientePosicionDTO, HistorialPosicionDTO, HistorialResumenDiaDTO, PosicionDTO, PositionFilter, VendedorDTO, VendedorId, VendedorListItem, VentaPosicionDTO, VentaPosicionEventoDTO } from './models/model';
import { Subscription, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { WSPositionService } from './ws-position.service';
import { PositionsService } from './positions.service';
import { VendedorService } from './vendedor.service';
import { TimeFormatter } from 'app/utils/time-formatter';
import { colorVendedor } from './vendor-color';
import { ANCLA_NODO, colorNodo, detectarParadas, htmlNodo, NodoParada, TAMANO_NODO } from './detectar-paradas';
import { agruparVentasPorLugar, etiquetaGrupo, GrupoVentas, resumenGrupo } from './agrupar-ventas';
import { VendorListComponent } from './vendor-list/vendor-list.component';
import { TramosTableComponent } from './tramos-table/tramos-table.component';
import { HistorialPanelComponent } from './historial-panel/historial-panel.component';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { COLOR_CLIENTE, contenidoPopupCliente, escaparHtml, iconoCliente, iconoVendedor, nombreVendedorRegistro, textoContador } from './capa-clientes';
import { ClientesPosicionService } from './clientes-posicion.service';
import { SimbologiaMapaComponent } from './simbologia-mapa/simbologia-mapa.component';
import { etiquetaDistancia, grupoLejos } from './distancia-venta';
import { TerritorioService } from './territorio.service';
import { comunasDelTerritorio, contornoExterior } from './capa-territorio';
import { CapaTerritorio } from './capa-territorio-mapa';
import { guardarVistaMapa, leerVistaMapa } from './vista-mapa';

type VistaMapa = 'recorrido' | 'ventas' | 'ambos';
const muestraRecorrido = (v: VistaMapa) => v !== 'ventas';
const muestraVentas = (v: VistaMapa) => v !== 'recorrido';
interface ConsultaMapa { codigo: string; tipo: string; nombre: string; fecha: string; }

@Component({
  selector: 'app-mapa',
  imports: [VendorListComponent, TramosTableComponent, HistorialPanelComponent, SimbologiaMapaComponent],
  templateUrl: './mapa.component.html',
  styleUrl: './mapa.component.scss'
})
export class MapaComponent implements AfterViewInit, OnDestroy {

  private subscription: Subscription = new Subscription();
  private posicionesActuales: Map<string, PosicionDTO> = new Map();

  @ViewChild('map', { static: true }) mapEl!: ElementRef<HTMLDivElement>;
  @ViewChild('herramientasMapa', { static: true }) herramientasEl!: ElementRef<HTMLDivElement>;
  private map!: L.Map;
  private markers: Map<string, L.Marker> = new Map();
  private historialLayer: L.LayerGroup = L.layerGroup();
  // Capa independiente de la del recorrido: hoy se muestra una u otra según
  // `vista`, pero quedan separadas para poder mostrarlas juntas más adelante.
  private ventasLayer: L.LayerGroup = L.layerGroup();
  private clientesLayer: L.LayerGroup = L.layerGroup();
  private ultimosClientes: ClientePosicionDTO[] = [];
  private clientesSolicitud = 0;
  private tooltipRefreshInterval?: ReturnType<typeof setInterval>;
  vendedores = signal<VendedorListItem[]>([]);
  private padronVendedores: VendedorDTO[] = [];

  toastMensaje = signal<string | null>(null);
  private toastTimeout?: ReturnType<typeof setTimeout>;

  private marcadorResaltado?: L.Marker;
  private resaltadoTimeout?: ReturnType<typeof setTimeout>;

  private trayectoriasPorVendedor: Map<string, L.LayerGroup> = new Map();
  private cargando: Set<string> = new Set();
  private desiredSelection: string | null = null; // Tracks the most recently desired selection while loads are in flight
  seleccionado = signal<string | null>(null);
  nodosSeleccionados = signal<NodoParada[]>([]);

  vista = signal<VistaMapa>('recorrido');
  /** Vendedor y día consultados (recorrido o ventas); null si no hay ninguno. */
  consulta = signal<ConsultaMapa | null>(null);

  clientesVisibles = signal(false);
  territorioVisible = signal(false);
  private territorio!: CapaTerritorio;
  private territorioSolicitud = 0;
  // Panel con el significado de cada símbolo, abierto con el botón (i) de la barra.
  simbologiaVisible = signal(false);
  /** "N de M clientes registrados" solo cuando hay un vendedor consultado; null si no. */
  contadorClientes = signal<string | null>(null);

  historialAbierto = signal(false);
  historialVendedor = signal<VendedorListItem | null>(null);
  historialFechas = signal<HistorialResumenDiaDTO[]>([]);
  historialCargando = signal(false);

  private mapInit = inject(MapInitializerService);
  private wsPosicionService = inject(WSPositionService);
  private positionService = inject(PositionsService);
  private vendedorService = inject(VendedorService);
  private clientesService = inject(ClientesPosicionService);
  private territorioService = inject(TerritorioService);
  private destroyRef = inject(DestroyRef);
  private modalService = inject(NgbModal);
  private reporteAbierto = false;


  ngAfterViewInit(): void {
    this.map = this.mapInit.createMap(this.mapEl.nativeElement);
    this.agregarHerramientasAlMapa();
    this.map.addLayer(this.historialLayer);
    this.territorio = new CapaTerritorio(this.map, codigo => this.nombreVendedor(codigo),
      codigo => colorVendedor(this.padronVendedores, codigo, '0'));
    this.ponerVistaInicial();
    this.loadInitialPositions();
    this.cargarPadronVendedores();
    this.wsPosicionService.connect();
    this.subscription = this.wsPosicionService.getPositions$().subscribe(
      (posicion: PosicionDTO) => {
        this.updatePositionOnMap(posicion);
      }
    );
    this.subscription.add(this.wsPosicionService.getVentasFinalizadas$().subscribe(
      evento => this.alFinalizarVenta(evento)
    ));
    this.tooltipRefreshInterval = setInterval(() => {
      this.markers.forEach((marker, key) => {
        const data = this.posicionesActuales.get(key);
        if (data) {
          this.updateTooltips(marker, data);
        }
      });
      this.actualizarListaVendedores();
    }, 1000);

  }

  /**
   * Con una vista guardada el mapa parte donde el usuario lo dejó; la primera vez (sin vista guardada)
   * encuadra el territorio. Desde ahí cada movimiento o zoom se guarda para la próxima visita.
   */
  private ponerVistaInicial(): void {
    const guardada = leerVistaMapa();
    if (guardada) {
      this.map.setView([guardada.lat, guardada.lng], guardada.zoom);
      this.guardarVistaAlMover();
    } else {
      this.encuadrarTerritorio();
    }
  }

  private guardarVistaAlMover(): void {
    this.map.on('moveend', () => guardarVistaMapa(this.map));
  }

  /** Encuadra las comunas del territorio (sin activar la capa); si no hay o falla, queda la vista por defecto. */
  private encuadrarTerritorio(): void {
    forkJoin({ geo: this.territorioService.comunas(), dto: this.territorioService.obtener() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ geo, dto }) => {
          const comunas = comunasDelTerritorio(geo, dto);
          // Se escucha antes de encuadrar para que el encuadre mismo quede guardado.
          this.guardarVistaAlMover();
          if (comunas.length > 0) {
            this.map.fitBounds(L.geoJSON(comunas.map(c => c.feature)).getBounds(), { padding: [20, 20] });
          }
        },
        error: () => this.guardarVistaAlMover()
      });
  }

  /**
   * Mueve los botones Clientes y Reporte a un control de Leaflet en la esquina superior
   * izquierda: Leaflet apila los controles de una misma esquina, así que quedan bajo + y −.
   * Angular sigue manejando el nodo (bindings y clics), solo cambia de lugar en el DOM.
   */
  private agregarHerramientasAlMapa(): void {
    const el = this.herramientasEl.nativeElement;
    L.DomEvent.disableClickPropagation(el);
    L.DomEvent.disableScrollPropagation(el);
    const Herramientas = L.Control.extend({ onAdd: () => el, onRemove: () => undefined });
    new Herramientas({ position: 'topleft' }).addTo(this.map);
  }

  ngOnDestroy(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
    if (this.tooltipRefreshInterval) {
      clearInterval(this.tooltipRefreshInterval);
    }
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }
    if (this.resaltadoTimeout) {
      clearTimeout(this.resaltadoTimeout);
    }
    // No desconectamos el WebSocket acá: WSPositionService es un singleton
    // root, se mantiene conectado durante toda la sesión de la app en vez
    // de reconectarse cada vez que se entra a esta página.
  }

  private updatePositionOnMap(data: PosicionDTO): void {
    const { vendedorId, vendedorCodigo, latitud, longitud } = data;
    const newLatLng = L.latLng(latitud, longitud);
    this.posicionesActuales.set(vendedorId, data);

    let marker = this.markers.get(vendedorId);
    if (this.markers.has(vendedorId)) {
      marker?.setLatLng(newLatLng);
    } else {
      const markerColor = colorVendedor(this.padronVendedores, vendedorId, vendedorCodigo);
      // Si es un vendedor nuevo, creamos el marcador y lo añadimos al mapa y al caché
      const label = this.generateLabel(data);
      // keyboard: false — Leaflet hace que cada marcador reciba el foco con Tab; con muchos
      // vendedores y paradas, Tab nunca llegaba a la lista. Desde el teclado, la lista de
      // vendedores y la tabla de tramos ofrecen las mismas acciones.
      marker = L.marker(newLatLng, { keyboard: false })
        .addTo(this.map);

      marker.on('click', () => {
        this.toggleTrayectoria({ codigo: vendedorId, tipo: vendedorCodigo, nombre: data.vendedorNombre });
      });

      marker.bindTooltip(
        label, {
        permanent: true,     // <--- Crucial: no se cierra
        direction: 'top',    // Aparece arriba del icono
        className: 'tooltip-vendedor-clean', // Para CSS personalizado
        offset: [-15, 10], // Ajuste fino para centrar el tooltip sobre el icono
        opacity: 0.9
      });
      marker.setIcon(this.createCustomIcon(markerColor)); // Asignamos el icono personalizado con el color específico
      this.markers.set(vendedorId, marker);
    }
    if (marker) {
      this.updateTooltips(marker, data);
    }
    this.actualizarListaVendedores();

  }
  generateLabel(pos: PosicionDTO): string {
    const popupHtml = `
        <div class="label-minimal">
            <div class="nombre">${pos.vendedorNombre}</div>
        </div>
    `;
    return popupHtml;
  }

  updateTooltips(marker: L.Marker, pos: PosicionDTO) {

    const popupHtml = this.generateLabel(pos);
    marker.setTooltipContent(popupHtml);
  }

  private cargarPadronVendedores(): void {
    this.vendedorService.getVendedores()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError((err) => {
          console.error('Error cargando el padrón de vendedores', err);
          return of([] as VendedorDTO[]);
        })
      )
      .subscribe((vendedores: VendedorDTO[]) => {
        this.padronVendedores = vendedores.filter(v => v.tipo === '0');
        this.actualizarListaVendedores();
        this.repintarColores();
      });
  }

  /** El padrón puede llegar después de dibujar posiciones y clientes: se repintan con el color elegido. */
  private repintarColores(): void {
    this.markers.forEach((marker, vendedorId) => {
      const posicion = this.posicionesActuales.get(vendedorId);
      if (posicion) {
        marker.setIcon(this.createCustomIcon(colorVendedor(this.padronVendedores, vendedorId, posicion.vendedorCodigo)));
      }
    });
    if (this.clientesVisibles() && this.ultimosClientes.length > 0) {
      this.dibujarClientes(this.ultimosClientes);
    }
    if (this.territorioVisible()) {
      this.territorio.repintar();
    }
  }

  /** Nombre del vendedor según el padrón; si no está, su código; "Sin vendedor" para los clientes sin vendedor. */
  private nombreVendedor(codigo: string | null): string {
    if (!codigo) return 'Sin vendedor';
    return this.padronVendedores.find(v => v.codigo.trim() === codigo.trim())?.nombre ?? codigo;
  }

  private colorCliente(c: ClientePosicionDTO): string {
    return c.codigoVendedorCliente
      ? colorVendedor(this.padronVendedores, c.codigoVendedorCliente, '0')
      : COLOR_CLIENTE;
  }

  private actualizarListaVendedores(): void {
    const ahora = Date.now();
    const items: VendedorListItem[] = this.padronVendedores.map((vendedor) => {
      const key = `${vendedor.codigo}_${vendedor.tipo}`;
      const posicion = this.posicionesActuales.get(vendedor.codigo);
      const online = posicion
        ? (ahora - new Date(posicion.fechaHora).getTime()) < 2 * 60 * 1000
        : false;
      return {
        vendedorId: vendedor.codigo,
        vendedorCodigo: vendedor.tipo,
        vendedorNombre: vendedor.nombre,
        color: colorVendedor(this.padronVendedores, vendedor.codigo, vendedor.tipo),
        fechaHora: posicion?.fechaHora ?? '',
        tiempoRelativo: TimeFormatter.formatRelativeTime(posicion?.fechaHora ?? ''),
        online
      };
    });
    this.vendedores.set(items);
  }

  centrarEnVendedor(vendedorId: string): void {
    const marker = this.markers.get(vendedorId);
    if (marker) {
      this.map.setView(marker.getLatLng(), this.map.getZoom());
    }
  }

  centrarEnNodoDelMapa(punto: { latitud: number; longitud: number }): void {
    this.map.setView([punto.latitud, punto.longitud], this.map.getZoom());
    this.resaltarPunto(punto);
  }

  private resaltarPunto(punto: { latitud: number; longitud: number }): void {
    if (this.marcadorResaltado) {
      this.map.removeLayer(this.marcadorResaltado);
    }
    if (this.resaltadoTimeout) {
      clearTimeout(this.resaltadoTimeout);
    }

    this.marcadorResaltado = L.marker([punto.latitud, punto.longitud], {
      keyboard: false,
      icon: L.divIcon({
        html: '<div class="resaltado-punto-pulso"></div>',
        className: 'custom-resaltado-punto-icon',
        iconSize: [36, 36],
        iconAnchor: [18, 18]
      }),
      interactive: false
    }).addTo(this.map);

    this.resaltadoTimeout = setTimeout(() => {
      if (this.marcadorResaltado) {
        this.map.removeLayer(this.marcadorResaltado);
        this.marcadorResaltado = undefined;
      }
    }, 1500);
  }

  private loadInitialPositions(): void {
    this.positionService.getActualPositions()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((posiciones: PosicionDTO[]) => {
        // No mueve el mapa: la vista inicial la decide ponerVistaInicial().
        posiciones.forEach(posicion => {
          this.updatePositionOnMap(posicion)
        });
      });
  }

  /** `aaaa-mm-dd` → `dd/mm/aaaa`, para la leyenda de lo que se está viendo. */
  fechaLegible(fecha: string): string {
    const [anio, mes, dia] = fecha.split('-');
    return `${dia}/${mes}/${anio}`;
  }

  toggleTrayectoria(vendedor: VendedorId & { nombre: string }): void {
    const key = `${vendedor.codigo}_${vendedor.tipo}`;

    if (key === this.seleccionado()) {
      this.ocultarTrayectoria(key);
      this.seleccionado.set(null);
      this.desiredSelection = null;
      this.limpiarConsulta();
      return;
    }

    if (this.cargando.has(key)) {
      this.desiredSelection = key;
      return;
    }

    const hoy = new Date().toLocaleDateString('en-CA'); // Formato YYYY-MM-DD en huso horario local
    this.cargarTrayectoria(vendedor, hoy, `Sin recorrido registrado hoy para ${vendedor.nombre}`);
  }

  /** Carga el diálogo (y con él jsPDF) solo al pedir el reporte, para no inflar el chunk del mapa. */
  async abrirReporte(): Promise<void> {
    if (this.reporteAbierto) return;
    this.reporteAbierto = true;
    try {
      const { ReporteUbicacionesDialogComponent } = await import(
        './reporte-ubicaciones/reporte-ubicaciones-dialog/reporte-ubicaciones-dialog.component'
      );
      const modalRef = this.modalService.open(ReporteUbicacionesDialogComponent, {
        size: 'lg',
        scrollable: true,
        backdrop: 'static',
      });
      modalRef.componentInstance.vendedores = this.vendedores();
      // Se libera al cerrar o descartar el modal.
      modalRef.result.catch(() => undefined).finally(() => (this.reporteAbierto = false));
    } catch {
      this.reporteAbierto = false;
      this.mostrarToast('No se pudo abrir el reporte. Recargue la página e intente de nuevo.');
    }
  }

  abrirHistorial(vendedor: VendedorListItem): void {
    const key = `${vendedor.vendedorId}_${vendedor.vendedorCodigo}`;
    this.historialVendedor.set(vendedor);
    this.historialAbierto.set(true);
    this.historialCargando.set(true);
    this.historialFechas.set([]);

    if (this.seleccionado() !== key) {
      const hoy = new Date().toLocaleDateString('en-CA');
      this.cargarTrayectoria(
        { codigo: vendedor.vendedorId, tipo: vendedor.vendedorCodigo, nombre: vendedor.vendedorNombre },
        hoy,
        `Sin recorrido registrado hoy para ${vendedor.vendedorNombre}`
      );
    }

    this.positionService.getResumenHistorico(vendedor.vendedorId, vendedor.vendedorCodigo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: fechas => {
          this.historialCargando.set(false);
          this.historialFechas.set(fechas);
        },
        error: () => {
          this.historialCargando.set(false);
          this.mostrarToast(`No se pudo obtener el historial de ${vendedor.vendedorNombre}`);
        }
      });
  }

  seleccionarFechaHistorial(dia: string): void {
    const vendedor = this.historialVendedor();
    if (!vendedor) return;
    this.historialAbierto.set(false);
    this.cargarTrayectoria(
      { codigo: vendedor.vendedorId, tipo: vendedor.vendedorCodigo, nombre: vendedor.vendedorNombre },
      dia,
      `Sin recorrido registrado el ${dia} para ${vendedor.vendedorNombre}`
    );
  }

  cerrarHistorial(): void {
    this.historialAbierto.set(false);
  }

  private cargarTrayectoria(vendedor: VendedorId & { nombre: string }, fecha: string, mensajeVacio: string): void {
    const key = `${vendedor.codigo}_${vendedor.tipo}`;

    // Hide any currently displayed trajectory (whether in-flight or completed)
    const anterior = this.seleccionado();
    if (anterior !== null) {
      this.ocultarTrayectoria(anterior);
      this.seleccionado.set(null);
    }

    // Track that this key is the currently desired selection
    this.desiredSelection = key;

    const codigoAnterior = this.consulta()?.codigo;
    this.consulta.set({ codigo: vendedor.codigo, tipo: vendedor.tipo, nombre: vendedor.nombre, fecha });
    if (codigoAnterior !== vendedor.codigo) {
      this.cargarClientes(false);
    }
    if (muestraVentas(this.vista())) {
      this.cargarVentas(this.vista() === 'ventas');
    }

    const filter: PositionFilter = {
      vendedorIds: [{ codigo: vendedor.codigo, tipo: vendedor.tipo }],
      dia: fecha
    };

    this.cargando.add(key);

    this.positionService.getHistoric(filter)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: puntos => {
          this.cargando.delete(key);
          // Only display if this response is still the desired selection
          if (key !== this.desiredSelection) {
            return;
          }
          if (puntos.length === 0) {
            this.mostrarToast(mensajeVacio);
            return;
          }
          this.mostrarTrayectoria(key, vendedor.codigo, vendedor.tipo, puntos);
        },
        error: () => {
          this.cargando.delete(key);
          // Only show error toast if this response was still desired
          if (key === this.desiredSelection) {
            this.mostrarToast(`No se pudo obtener el recorrido de ${vendedor.nombre}`);
          }
        }
      });
  }

  private ocultarTrayectoria(key: string): void {
    this.nodosSeleccionados.set([]);
    const layer = this.trayectoriasPorVendedor.get(key);
    if (!layer) return;
    this.historialLayer.removeLayer(layer);
    this.trayectoriasPorVendedor.delete(key);
  }

  private mostrarToast(mensaje: string): void {
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }
    this.toastMensaje.set(mensaje);
    this.toastTimeout = setTimeout(() => this.toastMensaje.set(null), 3000);
  }

  private mostrarTrayectoria(key: string, codigo: string, tipo: string, puntos: HistorialPosicionDTO[]): void {
    const color = colorVendedor(this.padronVendedores, codigo, tipo);
    const grupo = L.layerGroup();
    const coordenadas = puntos.map(p => [p.latitud, p.longitud]) as L.LatLngExpression[];

    const polyline = L.polyline(coordenadas, {
      color,
      weight: 5,
      opacity: 0.8,
      smoothFactor: 1
    });
    polyline.bindPopup(`<b>Recorrido de hoy:</b> ${puntos[0].vendedorNombre}`);
    polyline.addTo(grupo);

    const nodos = detectarParadas(puntos);
    nodos.forEach(nodo => {
      const marker = L.marker([nodo.latitud, nodo.longitud], {
        keyboard: false,
        icon: this.crearIconoNodo(nodo.numero, colorNodo(nodo))
      });

      const horaComienzo = new Date(nodo.comienzo).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
      const esParadaReal = nodo.esParada;
      let etiqueta: string;
      if (esParadaReal) {
        const horaFin = new Date(nodo.fin).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
        etiqueta = `Parada ${nodo.numero} — ${horaComienzo} a ${horaFin}`;
      } else if (nodo.esInicio) {
        etiqueta = `Inicio — ${horaComienzo}`;
      } else {
        etiqueta = `Última posición — ${horaComienzo}`;
      }
      marker.bindPopup(etiqueta);
      marker.addTo(grupo);
    });

    grupo.addTo(this.historialLayer);
    this.trayectoriasPorVendedor.set(key, grupo);

    this.seleccionado.set(key);
    this.nodosSeleccionados.set(nodos);

    this.ajustarVistaATrayectoriasVisibles();
  }

  /** Alterna entre el recorrido GPS y las ventas finalizadas del vendedor y día consultados. */
  readonly opcionesVista: { valor: VistaMapa; texto: string }[] = [
    { valor: 'recorrido', texto: 'Recorrido' },
    { valor: 'ventas', texto: 'Ventas' },
    { valor: 'ambos', texto: 'Ambos' },
  ];

  /**
   * Recorrido GPS, ventas finalizadas, o ambos superpuestos, para el vendedor y
   * día consultados. Las ventas se piden solo al pasar a una vista que las
   * muestra y antes no se veían; en Ambos no se mueve el mapa del recorrido.
   */
  cambiarVista(vista: VistaMapa): void {
    const anterior = this.vista();
    if (vista === anterior) return;
    this.vista.set(vista);
    this.mostrarCapa(this.historialLayer, muestraRecorrido(vista));
    this.mostrarCapa(this.ventasLayer, muestraVentas(vista));
    if (muestraVentas(vista) && !muestraVentas(anterior)) {
      this.cargarVentas(vista === 'ventas');
    }
  }

  private mostrarCapa(capa: L.LayerGroup, visible: boolean): void {
    if (visible) {
      this.map.addLayer(capa);
    } else {
      this.map.removeLayer(capa);
    }
  }

  private limpiarConsulta(): void {
    this.consulta.set(null);
    this.cargarClientes(true);
    this.ventasLayer.clearLayers();
    this.cambiarVista('recorrido');
  }

  alternarSimbologia(): void {
    this.simbologiaVisible.update(v => !v);
  }

  alternarClientes(): void {
    const visible = !this.clientesVisibles();
    this.clientesVisibles.set(visible);
    this.mostrarCapa(this.clientesLayer, visible);
    if (visible) {
      this.cargarClientes(true);
    } else {
      this.clientesSolicitud++;
      this.clientesLayer.clearLayers();
      this.ultimosClientes = [];
      this.contadorClientes.set(null);
    }
  }

  alternarTerritorio(): void {
    const visible = !this.territorioVisible();
    this.territorioVisible.set(visible);
    if (visible) {
      this.territorio.activar();
      this.cargarTerritorio();
    } else {
      this.territorioSolicitud++;
      this.territorio.desactivar();
    }
  }

  /**
   * Pide en paralelo los límites comunales (fijos, cacheados) y el reparto en vivo; descarta respuestas
   * viejas. No mueve la vista salvo que el mapa esté vacío, para no perder el zoom del usuario.
   */
  private cargarTerritorio(): void {
    const solicitud = ++this.territorioSolicitud;
    const vigente = () => solicitud === this.territorioSolicitud && this.territorioVisible();
    forkJoin({ geo: this.territorioService.comunas(), dto: this.territorioService.obtener() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ geo, dto }) => {
          if (!vigente()) return;
          const comunas = comunasDelTerritorio(geo, dto);
          this.territorio.dibujar(comunas);
          if (comunas.length > 0 && this.markers.size === 0 && !this.clientesVisibles()) {
            this.map.fitBounds(this.territorio.relleno.getBounds(), { padding: [20, 20] });
          }
          contornoExterior(comunas)
            .then(contorno => { if (vigente()) this.territorio.ponerContorno(contorno); })
            .catch(err => console.error('No se pudo calcular el contorno del territorio', err));
        },
        error: () => {
          if (!vigente()) return;
          this.territorio.limpiar();
          this.mostrarToast('No se pudo obtener el territorio');
        }
      });
  }

  /** Con la capa activa, pide los clientes del vendedor consultado (o todos); descarta respuestas viejas. */
  private cargarClientes(ajustarVista: boolean): void {
    if (!this.clientesVisibles()) return;
    const solicitud = ++this.clientesSolicitud;
    const codigo = this.consulta()?.codigo;
    this.clientesService.listar(codigo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: respuesta => {
          if (solicitud !== this.clientesSolicitud) return;
          this.clientesLayer.clearLayers();
          this.ultimosClientes = respuesta.posiciones;
          this.contadorClientes.set(codigo ? textoContador(respuesta.posiciones.length, respuesta.totalClientes) : null);
          if (respuesta.posiciones.length === 0) {
            this.mostrarToast('Ningún cliente con ubicación registrada');
            return;
          }
          const bounds = this.dibujarClientes(respuesta.posiciones);
          if (ajustarVista) {
            this.map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
          }
        },
        error: () => {
          if (solicitud === this.clientesSolicitud) {
            this.clientesLayer.clearLayers();
            this.ultimosClientes = [];
            this.contadorClientes.set(null);
            this.mostrarToast('No se pudo obtener los clientes');
          }
        }
      });
  }

  /** Dibuja un pin por cliente con el color de su vendedor; devuelve los límites que abarcan. */
  private dibujarClientes(clientes: ClientePosicionDTO[]): L.LatLngBounds {
    this.clientesLayer.clearLayers();
    const bounds = L.latLngBounds([]);
    clientes.forEach(c => {
      const latLng = L.latLng(c.latitud, c.longitud);
      L.marker(latLng, { keyboard: false, title: c.razon ?? c.codigo, icon: iconoCliente(this.colorCliente(c)) })
        .bindPopup(() => contenidoPopupCliente(c, nombreVendedorRegistro(this.padronVendedores, c.codigoVendedorRegistro)))
        .addTo(this.clientesLayer);
      bounds.extend(latLng);
    });
    return bounds;
  }

  private cargarVentas(ajustarVista = true): void {
    const consulta = this.consulta();
    if (!consulta) return;
    this.ventasLayer.clearLayers();
    this.positionService.getVentasDelDia(consulta.codigo, consulta.tipo, consulta.fecha)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ventas => {
          // Se descarta si mientras tanto se cambió de vendedor, de día o de vista.
          if (this.consulta() !== consulta || !muestraVentas(this.vista())) return;
          this.ventasLayer.clearLayers();
          this.mostrarVentas(ventas, consulta, ajustarVista);
        },
        error: () => {
          if (this.consulta() === consulta) {
            this.mostrarToast(`No se pudo obtener las ventas de ${consulta.nombre}`);
          }
        }
      });
  }

  /** Recarga la vista Ventas si la venta finalizada es del vendedor y día que se están mirando. */
  private alFinalizarVenta(evento: VentaPosicionEventoDTO): void {
    const consulta = this.consulta();
    if (!consulta || !muestraVentas(this.vista())) return;
    const mismoVendedor = evento.codigoVendedor?.trim() === consulta.codigo.trim()
      && evento.tipoVendedor?.trim() === consulta.tipo.trim();
    if (mismoVendedor && evento.fecha === consulta.fecha) {
      this.cargarVentas(false);
    }
  }

  private mostrarVentas(ventas: VentaPosicionDTO[], consulta: ConsultaMapa, ajustarVista = true): void {
    // Las ventas sin posición no se dibujan, pero conservan su número (el orden real).
    // `!= null` cubre también un JSON que omita los campos nulos.
    const dibujables = ventas.filter(v => v.finLat != null && v.finLon != null);
    if (ventas.length === 0) {
      this.mostrarToast(`Sin ventas finalizadas el ${consulta.fecha} para ${consulta.nombre}`);
      return;
    }
    if (dibujables.length === 0) {
      const n = ventas.length;
      this.mostrarToast(`${n} ${n === 1 ? 'venta finalizada' : 'ventas finalizadas'} el ${consulta.fecha} sin posición GPS para ${consulta.nombre}`);
      return;
    }
    const bounds = L.latLngBounds([]);
    const color = colorVendedor(this.padronVendedores, consulta.codigo, consulta.tipo);
    agruparVentasPorLugar(dibujables).forEach(grupo => {
      const latLng = L.latLng(grupo.latitud, grupo.longitud);
      this.crearMarcadorGrupo(grupo, latLng, color).addTo(this.ventasLayer);
      bounds.extend(latLng);
    });
    // En una recarga por aviso en vivo no se mueve el mapa que el usuario está mirando.
    if (ajustarVista) {
      this.map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    }
  }

  /**
   * Un marcador por lugar: muestra el número de la venta o, si hay varias, un
   * marcador apilado con la cantidad ("×3"). Al pasar el mouse (o tocar) abre
   * la lista de las ventas de ese punto; al pasar o tocar una se ve su información.
   */
  private crearMarcadorGrupo(grupo: GrupoVentas, latLng: L.LatLng, color: string): L.Marker {
    const marcador = L.marker(latLng, {
      keyboard: false,
      icon: this.crearIconoVenta(etiquetaGrupo(grupo), grupo.ventas.length > 1, color, grupoLejos(grupo.ventas)),
      // En Ambos, las ventas quedan por encima de los nodos de parada del recorrido.
      zIndexOffset: 1000,
      title: resumenGrupo(grupo)
    });
    const contenido = this.crearContenidoGrupo(grupo);
    marcador.bindPopup(contenido, { closeButton: false, autoPan: false, className: 'popup-ventas', minWidth: 280, maxWidth: 360 });

    let cierre: ReturnType<typeof setTimeout> | undefined;
    const mantener = () => { if (cierre) { clearTimeout(cierre); cierre = undefined; } };
    const cerrarLuego = () => { mantener(); cierre = setTimeout(() => marcador.closePopup(), 300); };
    marcador.on('mouseover', () => { mantener(); marcador.openPopup(); });
    marcador.on('mouseout', cerrarLuego);
    // Mientras el mouse está sobre la lista, el popup sigue abierto.
    contenido.addEventListener('mouseenter', mantener);
    contenido.addEventListener('mouseleave', cerrarLuego);
    return marcador;
  }

  private crearContenidoGrupo(grupo: GrupoVentas): HTMLElement {
    const contenido = document.createElement('div');
    contenido.className = 'contenido-ventas';
    const detalle = document.createElement('div');
    detalle.className = 'detalle-venta';

    if (grupo.ventas.length === 1) {
      detalle.innerHTML = this.etiquetaVenta(grupo.ventas[0]);
      contenido.appendChild(detalle);
      return contenido;
    }

    const titulo = document.createElement('div');
    titulo.className = 'titulo-ventas';
    titulo.textContent = `${grupo.ventas.length} ventas en este punto`;
    const lista = document.createElement('ul');
    lista.className = 'lista-ventas';
    // Más de 3 ventas: la lista se limita a 3 filas visibles y se desplaza.
    if (grupo.ventas.length > 3) lista.classList.add('con-scroll');
    grupo.ventas.forEach(venta => {
      const item = document.createElement('li');
      item.dataset['venta'] = String(venta.numero);
      item.tabIndex = 0;
      item.textContent = `Venta ${venta.numero} — ${venta.nombreCliente} · ${this.horaFin(venta)}`;
      const mostrar = () => {
        lista.querySelectorAll('li').forEach(li => li.classList.remove('activa'));
        item.classList.add('activa');
        detalle.innerHTML = this.etiquetaVenta(venta);
        detalle.hidden = false;
      };
      item.addEventListener('mouseenter', mostrar);
      item.addEventListener('click', mostrar);
      item.addEventListener('focus', mostrar);
      lista.appendChild(item);
    });
    // Sin texto de ayuda: el detalle aparece recién al pasar o tocar una venta.
    detalle.hidden = true;
    contenido.append(titulo, lista, detalle);
    return contenido;
  }

  private horaFin(venta: VentaPosicionDTO): string {
    return new Date(venta.finHora).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  /** Círculo con el color del vendedor; si alguna venta quedó a más del umbral de su cliente, cuadrado. */
  private crearIconoVenta(etiqueta: string, apilado: boolean, color: string, lejos: boolean): L.DivIcon {
    // El apilado suma 4 px por las "hojas" que asoman detrás.
    const ancho = Math.max(24, 10 + etiqueta.length * 8) + (apilado ? 4 : 0);
    const clases = ['venta-badge', apilado ? 'venta-badge-pila' : '', lejos ? 'venta-badge-lejos' : ''].filter(Boolean).join(' ');
    return L.divIcon({
      html: `<div class="${clases}" style="background:${color};">${etiqueta}</div>`,
      className: 'custom-nodo-parada-icon',
      iconSize: [ancho, 24],
      iconAnchor: [ancho / 2, 12],
      popupAnchor: [0, -12]
    });
  }

  private etiquetaVenta(venta: VentaPosicionDTO): string {
    const detalle = [`Finalizada ${this.horaFin(venta)}`];
    if (venta.tiempoTotalMinutos != null) detalle.push(`${venta.tiempoTotalMinutos} min`);
    if (venta.reaperturas > 0) detalle.push(`${venta.reaperturas} ${venta.reaperturas === 1 ? 'reapertura' : 'reaperturas'}`);
    const total = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(venta.total);
    return `<b>Venta ${venta.numero}</b> — ${escaparHtml(venta.nombreCliente)}<br>${detalle.join(' · ')}<br>Total ${total}<br>${etiquetaDistancia(venta.distanciaClienteMetros)}`;
  }

  private crearIconoNodo(numero: number, colorFondo: string): L.DivIcon {
    return L.divIcon({
      html: htmlNodo(numero, colorFondo),
      className: 'custom-nodo-parada-icon',
      iconSize: TAMANO_NODO,
      iconAnchor: ANCLA_NODO,
      popupAnchor: [0, -ANCLA_NODO[1]]
    });
  }

  private ajustarVistaATrayectoriasVisibles(): void {
    const bounds = L.latLngBounds([]);
    this.trayectoriasPorVendedor.forEach(grupo => {
      grupo.eachLayer(capa => {
        if (capa instanceof L.Polyline) {
          bounds.extend(capa.getBounds());
        }
      });
    });
    if (bounds.isValid()) {
      this.map.fitBounds(bounds, { padding: [50, 50] });
    }
  }

  createCustomIcon(color: string): L.DivIcon {
    return iconoVendedor(color);
  }

}
