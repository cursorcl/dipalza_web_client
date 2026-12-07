import * as L from 'leaflet';
import type { Feature, MultiPolygon, Polygon } from 'geojson';
import { escaparHtml } from './capa-clientes';
import {
  COLOR_SIN_VENDEDOR, ComunaTerritorio, contenidoPopupComuna, ESTILO_CONTORNO, ESTILO_HOVER, ESTILO_LINEA,
  ESTILOS_SELECCION, OPACIDAD_HOVER, OPACIDAD_RELLENO, OPACIDAD_SELECCION,
} from './capa-territorio';

/**
 * Panes propios. El relleno va bajo overlayPane (400) para no tapar ni quitarle los clics al recorrido
 * del vendedor; las líneas, el resalte y el contorno van sobre él y bajo los marcadores (600).
 */
const PANE_RELLENO = 'territorioRelleno';
const PANES: [string, number, boolean][] = [
  [PANE_RELLENO, 350, true], ['territorioLineas', 450, false], ['territorioResalte', 460, false], ['territorioExterior', 470, false],
];
const ATRIBUCION = 'Límites © OpenStreetMap';

/**
 * Capa Territorio sobre el mapa: relleno por comuna con el color del vendedor que la cubre, bordes,
 * resalte al pasar el mouse, selección con tarjeta al hacer clic y contorno exterior.
 * Las líneas, el resalte y el contorno no capturan el mouse: los clics llegan al relleno o a los marcadores.
 */
export class CapaTerritorio {
  readonly relleno = L.featureGroup();
  readonly lineas = L.layerGroup();
  readonly resalte = L.layerGroup();
  readonly exterior = L.layerGroup();
  /** Comuna seleccionada (con su tarjeta abierta); null si ninguna. */
  seleccionada: string | null = null;

  private comunas: { comuna: ComunaTerritorio; capa: L.GeoJSON }[] = [];
  private resalteHover: L.LayerGroup | null = null;
  private resalteSeleccion: L.LayerGroup | null = null;
  private popup: L.Popup | null = null;
  /** El click de la comuna se propaga después al mapa: esta marca evita que el mapa la desmarque. */
  private clicEnComuna = false;

  constructor(
    private readonly map: L.Map,
    private readonly nombreDe: (codigo: string | null) => string,
    private readonly colorDe: (codigo: string) => string,
  ) {
    PANES.forEach(([nombre, z, interactivo]) => {
      const pane = map.getPane(nombre) ?? map.createPane(nombre);
      pane.style.zIndex = String(z);
      if (!interactivo) pane.style.pointerEvents = 'none';
    });
    // La tarjeta no se cierra sola en el preclick del mapa (closeOnClick: false): si lo hiciera, el
    // segundo clic sobre la comuna seleccionada la volvería a abrir en vez de desmarcarla. Un clic en el
    // mapa fuera de las comunas la cierra acá.
    map.on('click', () => {
      if (this.clicEnComuna) { this.clicEnComuna = false; return; }
      this.deseleccionar();
    });
  }

  activar(): void {
    [this.relleno, this.lineas, this.resalte, this.exterior].forEach(g => g.addTo(this.map));
  }

  desactivar(): void {
    this.limpiar();
    [this.relleno, this.lineas, this.resalte, this.exterior].forEach(g => this.map.removeLayer(g));
  }

  limpiar(): void {
    this.deseleccionar();
    this.quitarHover();
    this.comunas = [];
    [this.relleno, this.lineas, this.resalte, this.exterior].forEach(g => g.clearLayers());
  }

  dibujar(comunas: ComunaTerritorio[]): void {
    this.limpiar();
    comunas.forEach(c => {
      const capa = L.geoJSON(c.feature, {
        pane: PANE_RELLENO,
        attribution: ATRIBUCION,
        style: () => ({ stroke: false, fillColor: this.color(c.principal), fillOpacity: OPACIDAD_RELLENO }),
        onEachFeature: (_f, layer) => {
          layer.bindTooltip(this.textoTooltip(c), { sticky: true });
          layer.on({
            mouseover: () => this.alEntrar(c, capa),
            mouseout: () => this.alSalir(c, capa),
            click: (e: L.LeafletMouseEvent) => this.alHacerClic(c, capa, e.latlng),
          });
        },
      }).addTo(this.relleno);
      L.geoJSON(c.feature, { pane: 'territorioLineas', interactive: false, style: { ...ESTILO_LINEA, fill: false } })
        .addTo(this.lineas);
      this.comunas.push({ comuna: c, capa });
    });
  }

  ponerContorno(contorno: Feature<Polygon | MultiPolygon> | null): void {
    this.exterior.clearLayers();
    if (contorno) {
      L.geoJSON(contorno, { pane: 'territorioExterior', interactive: false, style: { ...ESTILO_CONTORNO, fill: false } })
        .addTo(this.exterior);
    }
  }

  /** El padrón cambió (llegó tarde o se editó un color): se repintan relleno, etiquetas y tarjeta. */
  repintar(): void {
    this.comunas.forEach(({ comuna, capa }) => {
      capa.setStyle({ fillColor: this.color(comuna.principal) });
      capa.eachLayer(l => l.setTooltipContent(this.textoTooltip(comuna)));
    });
    const sel = this.comunas.find(x => x.comuna.comuna === this.seleccionada);
    if (sel && this.popup) this.popup.setContent(this.contenido(sel.comuna));
  }

  private color(codigo: string | null): string {
    return codigo ? this.colorDe(codigo) : COLOR_SIN_VENDEDOR;
  }

  private textoTooltip(c: ComunaTerritorio): string {
    return `<b>${escaparHtml(c.comuna)}</b><br>${escaparHtml(this.nombreDe(c.principal))}`;
  }

  private contenido(c: ComunaTerritorio): string {
    return contenidoPopupComuna(c, this.nombreDe, codigo => this.color(codigo));
  }

  private contornoDe(c: ComunaTerritorio, estilos: L.PathOptions[]): L.LayerGroup {
    return L.layerGroup(estilos.map(e => L.geoJSON(c.feature,
      { pane: 'territorioResalte', interactive: false, style: { ...e, fill: false, lineJoin: 'round' } })));
  }

  private alEntrar(c: ComunaTerritorio, capa: L.GeoJSON): void {
    if (c.comuna === this.seleccionada) return;
    this.quitarHover();
    capa.setStyle({ fillOpacity: OPACIDAD_HOVER });
    this.resalteHover = this.contornoDe(c, [ESTILO_HOVER]).addTo(this.resalte);
  }

  private alSalir(c: ComunaTerritorio, capa: L.GeoJSON): void {
    if (c.comuna !== this.seleccionada) capa.setStyle({ fillOpacity: OPACIDAD_RELLENO });
    this.quitarHover();
  }

  private alHacerClic(c: ComunaTerritorio, capa: L.GeoJSON, latlng: L.LatLng): void {
    this.clicEnComuna = true;
    const misma = c.comuna === this.seleccionada;
    this.deseleccionar();
    this.quitarHover();
    if (misma) return;
    this.seleccionada = c.comuna;
    capa.setStyle({ fillOpacity: OPACIDAD_SELECCION });
    this.resalteSeleccion = this.contornoDe(c, ESTILOS_SELECCION).addTo(this.resalte);
    const popup = L.popup({ className: 'popup-territorio', maxWidth: 320, closeOnClick: false }).setLatLng(latlng).setContent(this.contenido(c));
    this.popup = popup;
    // Cerrar la tarjeta (botón ×, clic en el mapa u otra tarjeta) quita la selección.
    popup.on('remove', () => { if (this.popup === popup) this.deseleccionar(); });
    popup.openOn(this.map);
  }

  private deseleccionar(): void {
    const sel = this.comunas.find(x => x.comuna.comuna === this.seleccionada);
    if (sel) sel.capa.setStyle({ fillOpacity: OPACIDAD_RELLENO });
    if (this.resalteSeleccion) this.resalte.removeLayer(this.resalteSeleccion);
    this.resalteSeleccion = null;
    this.seleccionada = null;
    const popup = this.popup;
    this.popup = null;
    if (popup) this.map.closePopup(popup);
  }

  private quitarHover(): void {
    if (this.resalteHover) this.resalte.removeLayer(this.resalteHover);
    this.resalteHover = null;
  }
}
