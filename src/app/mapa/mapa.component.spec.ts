import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import * as L from 'leaflet';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Subject, take } from 'rxjs';

import { MapaComponent } from './mapa.component';
import { environment } from 'environments/environment';
import { colorForVendedor } from './vendor-color';
import { COLOR_CLIENTE } from './capa-clientes';
import { URL_COMUNAS } from './territorio.service';
import { WSPositionService } from './ws-position.service';
import { CLAVE_VISTA_MAPA } from './vista-mapa';
import { MAPA_CONFIG } from './mapa.config';

describe('MapaComponent', () => {
  let component: MapaComponent;
  let fixture: ComponentFixture<MapaComponent>;

  // Con una vista guardada el mapa no pide el territorio al arrancar; así los tests que no tratan de la
  // vista inicial parten igual que antes (centro y zoom por defecto) y sin peticiones extra.
  const vistaPorDefecto = JSON.stringify({ lat: MAPA_CONFIG.defaultCenter.lat, lng: MAPA_CONFIG.defaultCenter.lng, zoom: MAPA_CONFIG.defaultZoom });

  afterEach(() => localStorage.removeItem(CLAVE_VISTA_MAPA));

  beforeEach(async () => {
    localStorage.setItem(CLAVE_VISTA_MAPA, vistaPorDefecto);
    await TestBed.configureTestingModule({
      imports: [MapaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MapaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('leyenda_muestraVendedorYFechaConsultados', () => {
    expect(fixture.nativeElement.querySelector('.leyenda-consulta')).toBeNull();

    component.consulta.set({ codigo: '033', tipo: '0', nombre: 'JORGE ZAMORA', fecha: '2026-11-21' });
    fixture.detectChanges();

    const leyenda: HTMLElement = fixture.nativeElement.querySelector('.leyenda-consulta');
    expect(leyenda.textContent!.replace(/\s+/g, ' ').trim()).toBe('Viendo JORGE ZAMORA del día 21/11/2026');
  });

  it('simbologia_botonInfoMuestraYOcultaElPanel', () => {
    fixture.detectChanges();
    const boton: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-label="Simbología"]');
    expect(boton).not.toBeNull();
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    expect(fixture.nativeElement.querySelector('app-simbologia-mapa')).toBeNull();

    boton.click();
    fixture.detectChanges();
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('app-simbologia-mapa')).not.toBeNull();

    (fixture.nativeElement.querySelector('.simbologia__cerrar') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-simbologia-mapa')).toBeNull();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('centrarEnVendedor no lanza error si el vendedorId no tiene marcador', () => {
    expect(() => component.centrarEnVendedor('no-existe')).not.toThrow();
  });

  it('centrarEnNodoDelMapa centra el mapa en la latitud/longitud recibida', () => {
    component.centrarEnNodoDelMapa({ latitud: -34.5, longitud: -71.9 });

    const centro = (component as any).map.getCenter();
    expect(centro.lat).toBeCloseTo(-34.5, 5);
    expect(centro.lng).toBeCloseTo(-71.9, 5);
  });

  it('centrarEnNodoDelMapa agrega un resaltado temporal en el punto, que desaparece después de un tiempo', () => {
    jasmine.clock().install();

    component.centrarEnNodoDelMapa({ latitud: -34.5, longitud: -71.9 });

    const marcador = (component as any).marcadorResaltado;
    expect(marcador).toBeTruthy();
    expect((component as any).map.hasLayer(marcador)).toBeTrue();

    jasmine.clock().tick(1500);

    expect((component as any).marcadorResaltado).toBeUndefined();
    expect((component as any).map.hasLayer(marcador)).toBeFalse();

    jasmine.clock().uninstall();
  });

  it('un segundo centrarEnNodoDelMapa antes de que expire el resaltado anterior lo reemplaza (no deja dos marcadores)', () => {
    jasmine.clock().install();

    component.centrarEnNodoDelMapa({ latitud: -34.5, longitud: -71.9 });
    const primerMarcador = (component as any).marcadorResaltado;

    jasmine.clock().tick(500);
    component.centrarEnNodoDelMapa({ latitud: -35.0, longitud: -72.0 });
    const segundoMarcador = (component as any).marcadorResaltado;

    expect((component as any).map.hasLayer(primerMarcador)).toBeFalse();
    expect((component as any).map.hasLayer(segundoMarcador)).toBeTrue();

    jasmine.clock().uninstall();
  });

  it('un vendedor del padrón sin posición reportada aparece en la lista como "Sin datos" y offline', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    // La carga inicial de posiciones (GET /posicion) ya se dispara en ngAfterViewInit
    // dentro del beforeEach; la respondemos vacía para este caso.
    httpMock.expectOne(`${environment.apiUrl}/posicion`).flush([]);

    const reqVendedores = httpMock.expectOne(`${environment.apiUrl}/vendedores`);
    reqVendedores.flush([{ codigo: '001', tipo: '0', nombre: 'Juan Perez' }]);

    const lista = component.vendedores();
    expect(lista).toHaveSize(1);
    expect(lista[0].vendedorNombre).toBe('Juan Perez');
    expect(lista[0].tiempoRelativo).toBe('Sin datos');
    expect(lista[0].online).toBeFalse();
  });

  it('un vendedor del padrón con posición reportada aparece en la lista como online con color y tiempo relativo', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    const posicion = {
      vendedorId: '001',
      vendedorCodigo: '0',
      vendedorNombre: 'Juan Perez',
      fechaHora: new Date().toISOString(),
      latitud: -33.4,
      longitud: -70.6
    };

    httpMock.expectOne(`${environment.apiUrl}/posicion`).flush([posicion]);

    const reqVendedores = httpMock.expectOne(`${environment.apiUrl}/vendedores`);
    reqVendedores.flush([{ codigo: '001', tipo: '0', nombre: 'Juan Perez' }]);

    const lista = component.vendedores();
    expect(lista).toHaveSize(1);
    expect(lista[0].vendedorNombre).toBe('Juan Perez');
    expect(lista[0].online).toBeTrue();
    expect(lista[0].tiempoRelativo).not.toBe('Sin datos');
    expect(lista[0].color).toBeTruthy();
    expect(lista[0].color).toBe(colorForVendedor('001_0'));
  });

  it('solo muestra en la lista a los vendedores con tipo "0", descartando otros tipos del mismo padrón', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    httpMock.expectOne(`${environment.apiUrl}/posicion`).flush([]);

    const reqVendedores = httpMock.expectOne(`${environment.apiUrl}/vendedores`);
    reqVendedores.flush([
      { codigo: '001', tipo: '1', nombre: 'Cobrador Unico' },
      { codigo: '002', tipo: '0', nombre: 'Cristian Pavez' },
      { codigo: '002', tipo: '1', nombre: 'Cristian Pavez' }
    ]);

    const lista = component.vendedores();
    expect(lista).toHaveSize(1);
    expect(lista[0].vendedorNombre).toBe('Cristian Pavez');
  });

  it('si GET /vendedores falla, el componente no lanza error y la lista queda vacía', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    httpMock.expectOne(`${environment.apiUrl}/posicion`).flush([]);

    const reqVendedores = httpMock.expectOne(`${environment.apiUrl}/vendedores`);
    expect(() => {
      reqVendedores.flush(null, { status: 500, statusText: 'Server Error' });
    }).not.toThrow();

    expect(component.vendedores()).toEqual([]);
  });

  it('no muestra el toast cuando toastMensaje es null', () => {
    fixture.detectChanges();
    const toast = fixture.nativeElement.querySelector('.mapa-toast');
    expect(toast).toBeNull();
  });

  it('muestra el mensaje en pantalla cuando toastMensaje tiene un valor', () => {
    component.toastMensaje.set('Sin recorrido registrado hoy para Juan Perez');
    fixture.detectChanges();

    const toast = fixture.nativeElement.querySelector('.mapa-toast');
    expect(toast.textContent).toContain('Sin recorrido registrado hoy para Juan Perez');
  });

  it('toggleTrayectoria dibuja el recorrido del día y lo marca como seleccionado', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });

    const req = httpMock.expectOne(`${environment.apiUrl}/posicion/historico`);
    expect(req.request.method).toBe('POST');
    req.flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 },
      { id: 2, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:05:00', latitud: -33.41, longitud: -70.61 }
    ]);

    expect(component.seleccionado()).toBe('001_0');
  });

  it('toggleTrayectoria envía la fecha "dia" calculada en huso horario local (no UTC)', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });

    const req = httpMock.expectOne(`${environment.apiUrl}/posicion/historico`);
    expect(req.request.body.dia).toBe(new Date().toLocaleDateString('en-CA'));
    req.flush([]);
  });

  it('toggleTrayectoria oculta el recorrido si ya estaba visible', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 },
      { id: 2, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:05:00', latitud: -33.41, longitud: -70.61 }
    ]);
    expect(component.seleccionado()).toBe('001_0');

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });

    expect(component.seleccionado()).toBeNull();
    httpMock.expectNone(`${environment.apiUrl}/posicion/historico`);
  });

  it('toggleTrayectoria muestra un toast si no hay recorrido para hoy', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '002', tipo: '0', nombre: 'Ana Soto' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([]);

    expect(component.toastMensaje()).toBe('Sin recorrido registrado hoy para Ana Soto');
    expect(component.seleccionado()).toBeNull();
  });

  it('el toast se oculta automáticamente después de 3 segundos', () => {
    jasmine.clock().install();
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '002', tipo: '0', nombre: 'Ana Soto' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([]);
    expect(component.toastMensaje()).not.toBeNull();

    jasmine.clock().tick(3000);
    expect(component.toastMensaje()).toBeNull();

    jasmine.clock().uninstall();
  });

  it('al seleccionar otro vendedor, se reemplaza el recorrido anterior y la vista se ajusta al nuevo', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 }
    ]);
    expect(component.seleccionado()).toBe('001_0');
    expect((component as any).historialLayer.getLayers().length).toBe(1);

    component.toggleTrayectoria({ codigo: '002', tipo: '0', nombre: 'Ana Soto' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 2, vendedorId: '002', vendedorCodigo: '0', vendedorNombre: 'Ana Soto', fechaHora: '2026-07-26T09:00:00', latitud: -34.00, longitud: -71.00 }
    ]);

    expect(component.seleccionado()).toBe('002_0');
    expect((component as any).historialLayer.getLayers().length).toBe(1);

    const mapBounds = (component as any).map.getBounds();
    expect(mapBounds.contains(L.latLng(-34.00, -71.00))).toBeTrue();
  });

  it('el clic en el marker de un vendedor dibuja su recorrido del día', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    httpMock.expectOne(`${environment.apiUrl}/posicion`).flush([
      { vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: new Date().toISOString(), latitud: -33.40, longitud: -70.60 }
    ]);
    httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([{ codigo: '001', tipo: '0', nombre: 'Juan Perez' }]);

    const marker = (component as any).markers.get('001');
    expect(marker).toBeTruthy();

    marker.fire('click');

    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 }
    ]);

    expect(component.seleccionado()).toBe('001_0');
  });

  it('hacer clic en la fila de un vendedor en la lista dibuja su recorrido', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    httpMock.expectOne(`${environment.apiUrl}/posicion`).flush([]);
    httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([{ codigo: '001', tipo: '0', nombre: 'Juan Perez' }]);
    fixture.detectChanges();

    const fila: HTMLElement = fixture.nativeElement.querySelector('.vendor-list__item');
    expect(fila).toBeTruthy();

    fila.querySelector<HTMLElement>('.vendor-list__seleccionar')!.dispatchEvent(new Event('click'));

    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 }
    ]);

    expect(component.seleccionado()).toBe('001_0');
  });

  it('Tab llega a la lista de vendedores antes que al mapa, y los marcadores no son paradas de Tab', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    httpMock.expectOne(`${environment.apiUrl}/posicion`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 }
    ]);
    httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([{ codigo: '001', tipo: '0', nombre: 'Juan Perez' }]);
    fixture.detectChanges();

    const lista: HTMLElement = fixture.nativeElement.querySelector('app-vendor-list');
    const mapa: HTMLElement = fixture.nativeElement.querySelector('.map-container');
    expect(lista.compareDocumentPosition(mapa) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const marcadores: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('.leaflet-marker-icon');
    expect(marcadores.length).toBeGreaterThan(0);
    marcadores.forEach(m => expect(m.getAttribute('tabindex')).not.toBe('0'));
  });

  it('los controles del mapa están en español', () => {
    TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.leaflet-control-zoom-in').getAttribute('title')).toBe('Acercar');
    expect(fixture.nativeElement.querySelector('.leaflet-control-zoom-out').getAttribute('title')).toBe('Alejar');
    expect(fixture.nativeElement.querySelector('.leaflet-control-attribution').textContent).toContain('colaboradores de OpenStreetMap');
  });

  it('la fila no queda resaltada tras un historial vacío', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    httpMock.expectOne(`${environment.apiUrl}/posicion`).flush([]);
    httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([{ codigo: '002', tipo: '0', nombre: 'Ana Soto' }]);
    fixture.detectChanges();

    const fila: HTMLElement = fixture.nativeElement.querySelector('.vendor-list__item');
    fila.querySelector<HTMLElement>('.vendor-list__seleccionar')!.dispatchEvent(new Event('click'));

    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([]);
    fixture.detectChanges();

    expect(component.seleccionado()).toBeNull();
    expect(fila.classList.contains('vendor-list__item--selected')).toBeFalse();
  });

  it('un doble toggle rápido del mismo vendedor antes de que llegue la respuesta HTTP no dispara una segunda solicitud', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });

    const req = httpMock.expectOne(`${environment.apiUrl}/posicion/historico`);
    req.flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 },
      { id: 2, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:05:00', latitud: -33.41, longitud: -70.61 }
    ]);

    expect(component.seleccionado()).toBe('001_0');
    expect((component as any).historialLayer.getLayers().length).toBe(1);

    // Una vez resuelta la solicitud, el toggle nuevamente debe poder ocultar el recorrido.
    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    expect(component.seleccionado()).toBeNull();
  });

  it('al cambiar de vendedor antes de que la respuesta anterior llegue, solo se muestra el recorrido del último seleccionado', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    // Click vendor A — request in flight, not yet resolved
    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    // seleccionado is still null, request is pending

    // Click vendor B before A's response arrives
    component.toggleTrayectoria({ codigo: '002', tipo: '0', nombre: 'Ana Soto' });
    // Now we have two requests in flight for A and B

    // Collect both pending requests
    const requests = httpMock.match(`${environment.apiUrl}/posicion/historico`);
    expect(requests.length).toBe(2);

    // Resolve A's request first (stale response)
    requests[0].flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 }
    ]);
    // A's trajectory should NOT be displayed because B is now the desired selection

    // Resolve B's request (current selection)
    requests[1].flush([
      { id: 2, vendedorId: '002', vendedorCodigo: '0', vendedorNombre: 'Ana Soto', fechaHora: '2026-07-26T09:00:00', latitud: -34.00, longitud: -71.00 }
    ]);

    // Only B should be in seleccionado and displayed
    expect(component.seleccionado()).toBe('002_0');
    // Should have exactly one trajectory (B's, not A's)
    expect((component as any).historialLayer.getLayers().length).toBe(1);
  });

  it('un tercer clic rápido sobre el primer vendedor (mientras su solicitud sigue en curso) deja a ese vendedor seleccionado al llegar la respuesta', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    // Click vendor A — request in flight, not yet resolved
    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });

    // Click vendor B before A's response arrives — request in flight, desiredSelection becomes B
    component.toggleTrayectoria({ codigo: '002', tipo: '0', nombre: 'Ana Soto' });

    // Click vendor A again: A's request is still in flight, so this hits the
    // `cargando.has(key)` early-return branch. It must still record A as the
    // desired selection instead of leaving it as B.
    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });

    // No new request should have been made for the repeated click on A.
    const requests = httpMock.match(`${environment.apiUrl}/posicion/historico`);
    expect(requests.length).toBe(2);

    // Resolve A's request — since the user's last click was on A, this should display.
    requests[0].flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 }
    ]);

    // Resolve B's now-stale request — must be discarded since A is the desired selection.
    requests[1].flush([
      { id: 2, vendedorId: '002', vendedorCodigo: '0', vendedorNombre: 'Ana Soto', fechaHora: '2026-07-26T09:00:00', latitud: -34.00, longitud: -71.00 }
    ]);

    expect(component.seleccionado()).toBe('001_0');
    expect((component as any).historialLayer.getLayers().length).toBe(1);
  });

  it('muestra un toast y no marca al vendedor como seleccionado si getHistoric falla', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });

    const req = httpMock.expectOne(`${environment.apiUrl}/posicion/historico`);
    req.flush(null, { status: 500, statusText: 'Server Error' });

    expect(component.toastMensaje()).toBe('No se pudo obtener el recorrido de Juan Perez');
    expect(component.seleccionado()).toBeNull();
  });

  it('al hacer clic en el marker, la fila correspondiente en la lista queda resaltada', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    httpMock.expectOne(`${environment.apiUrl}/posicion`).flush([
      { vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: new Date().toISOString(), latitud: -33.40, longitud: -70.60 }
    ]);
    httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([{ codigo: '001', tipo: '0', nombre: 'Juan Perez' }]);

    const marker = (component as any).markers.get('001');
    marker.fire('click');
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 }
    ]);

    fixture.detectChanges();

    const fila: HTMLElement = fixture.nativeElement.querySelector('.vendor-list__item');
    expect(fila.classList.contains('vendor-list__item--selected')).toBeTrue();
  });

  it('mostrarTrayectoria dibuja un nodo numerado por cada parada detectada, no un punto por cada posición GPS', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 },
      { id: 2, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:05:00', latitud: -34.00, longitud: -71.00 }
    ]);

    const grupo = (component as any).trayectoriasPorVendedor.get('001_0') as L.LayerGroup;
    const marcadores = grupo.getLayers().filter(capa => capa instanceof L.Marker) as L.Marker[];

    expect(marcadores.length).toBe(2);
    const popups = marcadores.map(m => m.getPopup()?.getContent());
    expect(popups).toContain('Inicio — 09:00');
    expect(popups).toContain('Última posición — 09:05');
  });

  it('mostrarTrayectoria etiqueta una parada real de más de 10 minutos con su rango horario', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 },
      { id: 2, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:10:00', latitud: -34.00, longitud: -71.00 },
      { id: 3, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:25:00', latitud: -34.00, longitud: -71.00 },
      { id: 4, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:40:00', latitud: -35.00, longitud: -72.00 }
    ]);

    const grupo = (component as any).trayectoriasPorVendedor.get('001_0') as L.LayerGroup;
    const marcadores = grupo.getLayers().filter(capa => capa instanceof L.Marker) as L.Marker[];

    expect(marcadores.length).toBe(3);
    const popups = marcadores.map(m => m.getPopup()?.getContent());
    expect(popups).toContain('Inicio — 09:00');
    expect(popups).toContain('Parada 2 — 09:10 a 09:25');
    expect(popups).toContain('Última posición — 09:40');
  });

  it('mostrarTrayectoria puebla nodosSeleccionados con los mismos nodos que dibuja en el mapa', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 },
      { id: 2, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:05:00', latitud: -33.41, longitud: -70.61 }
    ]);
    fixture.detectChanges();

    expect(component.nodosSeleccionados().length).toBe(2);

    // El nuevo <app-tramos-table> dispara sus propias solicitudes de geocodificación;
    // las respondemos para no dejar solicitudes pendientes en el test.
    httpMock.match(`${environment.apiUrl}/geocodificacion/inversa`)
      .forEach(req => req.flush({ calle: 'Calle de prueba' }));
  });

  it('al deseleccionar un vendedor, nodosSeleccionados queda vacío', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 }
    ]);
    fixture.detectChanges();
    httpMock.match(`${environment.apiUrl}/geocodificacion/inversa`)
      .forEach(req => req.flush({ calle: 'Calle de prueba' }));

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });

    expect(component.nodosSeleccionados()).toEqual([]);
  });

  it('al cambiar a otro vendedor, nodosSeleccionados refleja solo los nodos del nuevo vendedor', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 }
    ]);
    fixture.detectChanges();
    httpMock.match(`${environment.apiUrl}/geocodificacion/inversa`)
      .forEach(req => req.flush({ calle: 'Calle de prueba' }));

    expect(component.nodosSeleccionados().length).toBe(1);

    component.toggleTrayectoria({ codigo: '002', tipo: '0', nombre: 'Ana Soto' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 2, vendedorId: '002', vendedorCodigo: '0', vendedorNombre: 'Ana Soto', fechaHora: '2026-07-26T09:00:00', latitud: -34.00, longitud: -71.00 },
      { id: 3, vendedorId: '002', vendedorCodigo: '0', vendedorNombre: 'Ana Soto', fechaHora: '2026-07-26T09:10:00', latitud: -34.10, longitud: -71.10 }
    ]);
    fixture.detectChanges();
    httpMock.match(`${environment.apiUrl}/geocodificacion/inversa`)
      .forEach(req => req.flush({ calle: 'Calle de prueba' }));

    expect(component.nodosSeleccionados().length).toBe(2);
  });

  it('abrirHistorial en un vendedor no seleccionado carga su recorrido de hoy y pide el resumen histórico', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.abrirHistorial({
      vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez',
      color: '#000', fechaHora: '', tiempoRelativo: '', online: false
    });

    const reqTrayectoria = httpMock.expectOne(`${environment.apiUrl}/posicion/historico`);
    expect(reqTrayectoria.request.body.dia).toBe(new Date().toLocaleDateString('en-CA'));
    reqTrayectoria.flush([]);

    const reqResumen = httpMock.expectOne(
      r => r.url === `${environment.apiUrl}/posicion/historico/resumen`
        && r.params.get('vendedorCodigo') === '001' && r.params.get('vendedorTipo') === '0'
    );
    reqResumen.flush([
      { dia: '2026-08-10', cantidadPuntos: 120, horaInicio: '2026-08-10T10:00:00', horaFin: '2026-08-10T19:00:00' }
    ]);

    expect(component.historialAbierto()).toBeTrue();
    expect(component.historialFechas().length).toBe(1);
    expect(component.historialCargando()).toBeFalse();
  });

  it('abrirHistorial en un vendedor ya seleccionado no vuelve a pedir su recorrido, solo el resumen histórico', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 }
    ]);
    expect(component.seleccionado()).toBe('001_0');

    component.abrirHistorial({
      vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez',
      color: '#000', fechaHora: '', tiempoRelativo: '', online: false
    });

    httpMock.expectNone(`${environment.apiUrl}/posicion/historico`);
    const reqResumen = httpMock.expectOne(`${environment.apiUrl}/posicion/historico/resumen?vendedorCodigo=001&vendedorTipo=0`);
    reqResumen.flush([]);

    expect(component.historialAbierto()).toBeTrue();
  });

  it('mientras el historial está abierto, el panel de tramos no se muestra aunque haya nodosSeleccionados', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 }
    ]);
    httpMock.match(`${environment.apiUrl}/geocodificacion/inversa`).forEach(req => req.flush({ calle: 'Calle de prueba' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-tramos-table')).toBeTruthy();

    component.abrirHistorial({
      vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez',
      color: '#000', fechaHora: '', tiempoRelativo: '', online: false
    });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico/resumen?vendedorCodigo=001&vendedorTipo=0`).flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-tramos-table')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-historial-panel')).toBeTruthy();
  });

  it('seleccionarFechaHistorial cierra el panel de historial y carga el recorrido de la fecha elegida', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.abrirHistorial({
      vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez',
      color: '#000', fechaHora: '', tiempoRelativo: '', online: false
    });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([]);
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico/resumen?vendedorCodigo=001&vendedorTipo=0`).flush([
      { dia: '2026-08-10', cantidadPuntos: 120, horaInicio: '2026-08-10T10:00:00', horaFin: '2026-08-10T19:00:00' }
    ]);

    component.seleccionarFechaHistorial('2026-08-10');

    expect(component.historialAbierto()).toBeFalse();
    const req = httpMock.expectOne(`${environment.apiUrl}/posicion/historico`);
    expect(req.request.body.dia).toBe('2026-08-10');
    req.flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-08-10T10:00:00', latitud: -33.40, longitud: -70.60 }
    ]);

    expect(component.seleccionado()).toBe('001_0');
  });

  it('cerrarHistorial oculta el panel de historial', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.abrirHistorial({
      vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez',
      color: '#000', fechaHora: '', tiempoRelativo: '', online: false
    });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([]);
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico/resumen?vendedorCodigo=001&vendedorTipo=0`).flush([]);
    expect(component.historialAbierto()).toBeTrue();

    component.cerrarHistorial();

    expect(component.historialAbierto()).toBeFalse();
  });

  it('si getResumenHistorico falla, muestra un toast y no lanza error', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    component.abrirHistorial({
      vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez',
      color: '#000', fechaHora: '', tiempoRelativo: '', online: false
    });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([]);
    const reqResumen = httpMock.expectOne(`${environment.apiUrl}/posicion/historico/resumen?vendedorCodigo=001&vendedorTipo=0`);
    reqResumen.flush(null, { status: 500, statusText: 'Server Error' });

    expect(component.toastMensaje()).toBe('No se pudo obtener el historial de Juan Perez');
    expect(component.historialCargando()).toBeFalse();
  });

  it('el ícono de historial de la lista de vendedores dispara abrirHistorial', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    httpMock.expectOne(`${environment.apiUrl}/posicion`).flush([]);
    httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([{ codigo: '001', tipo: '0', nombre: 'Juan Perez' }]);
    fixture.detectChanges();

    const boton: HTMLElement = fixture.nativeElement.querySelector('.vendor-list__historial-btn');
    boton.dispatchEvent(new Event('click', { bubbles: true }));

    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([]);
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico/resumen?vendedorCodigo=001&vendedorTipo=0`).flush([]);

    expect(component.historialAbierto()).toBeTrue();
  });

  it('abrirReporte dos veces seguidas abre un solo modal', async () => {
    const modal = TestBed.inject(NgbModal);
    const cerrar = new Subject<void>();
    const abrir = spyOn(modal, 'open').and.returnValue({
      componentInstance: {},
      result: cerrar.pipe(take(1)).toPromise(),
    } as any);
    await Promise.all([component.abrirReporte(), component.abrirReporte()]);
    expect(abrir).toHaveBeenCalledTimes(1);
    cerrar.next();
    await new Promise(r => setTimeout(r));
    await component.abrirReporte();
    expect(abrir).toHaveBeenCalledTimes(2);
    cerrar.next();
  });

  describe('vista Ventas', () => {
    const puntos = [
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 },
      { id: 2, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:05:00', latitud: -33.41, longitud: -70.61 }
    ];
    const venta = (numero: number, lat: number | null, lon: number | null) => ({
      numero, ventaId: 100 + numero, nombreCliente: `Cliente ${numero}`,
      inicioHora: '2026-11-21T09:00:00', finHora: '2026-11-21T09:20:00',
      finLat: lat, finLon: lon, tiempoTotalMinutos: 20, reaperturas: 0, total: 11900
    });

    const seleccionarJuan = (httpMock: HttpTestingController) => {
      component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
      httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush(puntos);
    };
    const pedidoVentas = (httpMock: HttpTestingController) =>
      httpMock.expectOne(r => r.url === `${environment.apiUrl}/ventas/posiciones`
        && r.params.get('codigoVendedor') === '001'
        && r.params.get('tipoVendedor') === '0'
        && r.params.get('fecha') === new Date().toLocaleDateString('en-CA'));
    const marcadoresDeVentas = (): L.Marker[] =>
      ((component as any).ventasLayer as L.LayerGroup).getLayers() as L.Marker[];

    it('al cambiar a vista Ventas muestra un marcador por venta con posición, con su número', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);

      component.cambiarVista('ventas');
      pedidoVentas(httpMock).flush([venta(1, -33.40, -70.60), venta(2, null, null), venta(3, -33.42, -70.62)]);

      const marcadores = marcadoresDeVentas();
      expect(marcadores.length).toBe(2);
      const numeros = marcadores.map(m => (m.options.icon as L.DivIcon).options.html as string);
      expect(numeros[0]).toContain('>1<');
      expect(numeros[1]).toContain('>3<');
      expect((component as any).map.hasLayer((component as any).ventasLayer)).toBeTrue();
      expect((component as any).map.hasLayer((component as any).historialLayer)).toBeFalse();
    });

    const htmlIcono = (m: L.Marker) => (m.options.icon as L.DivIcon).options.html as string;
    const contenidoPopup = (m: L.Marker) => m.getPopup()!.getContent() as HTMLElement;

    it('las ventas hechas en el mismo lugar se muestran como un solo marcador apilado "×n"', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);

      component.cambiarVista('ventas');
      pedidoVentas(httpMock).flush([venta(1, -33.40, -70.60), venta(2, -33.42, -70.62), venta(3, -33.42, -70.62)]);

      const marcadores = marcadoresDeVentas();
      expect(marcadores.length).toBe(2);
      expect(htmlIcono(marcadores[0])).toContain('>1<');
      expect(htmlIcono(marcadores[0])).not.toContain('venta-badge-pila');
      expect(htmlIcono(marcadores[1])).toContain('>×2<');
      expect(htmlIcono(marcadores[1])).toContain('venta-badge-pila');
      expect(marcadores[1].options.title).toBe('2 ventas: 2 y 3');
    });

    it('al pasar el mouse por un marcador de varias ventas lista las ventas de ese punto', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);
      component.cambiarVista('ventas');
      pedidoVentas(httpMock).flush([venta(2, -33.42, -70.62), venta(3, -33.42, -70.62)]);
      const [marcador] = marcadoresDeVentas();

      marcador.fire('mouseover');

      expect(marcador.isPopupOpen()).toBeTrue();
      const items = Array.from(contenidoPopup(marcador).querySelectorAll('[data-venta]')).map(e => e.textContent);
      expect(items.length).toBe(2);
      expect(items[0]).toContain('Venta 2');
      expect(items[0]).toContain('Cliente 2');
      expect(items[1]).toContain('Cliente 3');
    });

    it('el popup de varias ventas no muestra texto de ayuda y es más ancho', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);
      component.cambiarVista('ventas');
      pedidoVentas(httpMock).flush([venta(2, -33.42, -70.62), venta(3, -33.42, -70.62)]);
      const [marcador] = marcadoresDeVentas();

      marcador.fire('mouseover');

      const detalle = contenidoPopup(marcador).querySelector('.detalle-venta') as HTMLElement;
      expect(detalle.textContent).toBe('');
      expect(detalle.hidden).toBeTrue();
      expect(marcador.getPopup()!.options.minWidth).toBeGreaterThanOrEqual(260);
    });

    it('la lista tiene scroll solo cuando hay más de 3 ventas en el punto', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);
      component.cambiarVista('ventas');
      pedidoVentas(httpMock).flush([
        venta(1, -33.40, -70.60), venta(2, -33.40, -70.60), venta(3, -33.40, -70.60),
        venta(4, -33.42, -70.62), venta(5, -33.42, -70.62), venta(6, -33.42, -70.62), venta(7, -33.42, -70.62)
      ]);
      const [deTres, deCuatro] = marcadoresDeVentas();

      expect(contenidoPopup(deTres).querySelector('.lista-ventas')!.classList).not.toContain('con-scroll');
      expect(contenidoPopup(deCuatro).querySelector('.lista-ventas')!.classList).toContain('con-scroll');
    });

    it('al pasar el mouse por una venta de la lista muestra su información', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);
      component.cambiarVista('ventas');
      pedidoVentas(httpMock).flush([venta(2, -33.42, -70.62), venta(3, -33.42, -70.62)]);
      const [marcador] = marcadoresDeVentas();
      marcador.fire('mouseover');
      const contenido = contenidoPopup(marcador);

      contenido.querySelector('[data-venta="3"]')!.dispatchEvent(new MouseEvent('mouseenter'));

      const detalle = contenido.querySelector('.detalle-venta')!.textContent!;
      expect(detalle).toContain('Venta 3');
      expect(detalle).toContain('20 min');
      expect(detalle).toContain('Total');
    });

    it('una venta sola muestra su información al pasar el mouse', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);
      component.cambiarVista('ventas');
      pedidoVentas(httpMock).flush([venta(1, -33.40, -70.60)]);
      const [marcador] = marcadoresDeVentas();

      marcador.fire('mouseover');

      expect(contenidoPopup(marcador).textContent).toContain('Venta 1');
      expect(contenidoPopup(marcador).querySelectorAll('[data-venta]').length).toBe(0);
    });

    it('un aviso de venta finalizada del vendedor y día consultados recarga la vista Ventas', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      const ws = TestBed.inject(WSPositionService) as any;
      seleccionarJuan(httpMock);
      component.cambiarVista('ventas');
      pedidoVentas(httpMock).flush([venta(1, -33.40, -70.60)]);

      ws.ventaFinalizadaSubject.next({ codigoVendedor: '001', tipoVendedor: '0', fecha: new Date().toLocaleDateString('en-CA'), ventaId: 102 });
      pedidoVentas(httpMock).flush([venta(1, -33.40, -70.60), venta(2, -33.42, -70.62)]);

      expect(marcadoresDeVentas().length).toBe(2);
    });

    it('un aviso de otro vendedor no recarga la vista Ventas', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      const ws = TestBed.inject(WSPositionService) as any;
      seleccionarJuan(httpMock);
      component.cambiarVista('ventas');
      pedidoVentas(httpMock).flush([venta(1, -33.40, -70.60)]);

      ws.ventaFinalizadaSubject.next({ codigoVendedor: '002', tipoVendedor: '0', fecha: new Date().toLocaleDateString('en-CA'), ventaId: 9 });

      httpMock.expectNone(r => r.url === `${environment.apiUrl}/ventas/posiciones`);
    });

    const capaVisible = (capa: string) => (component as any).map.hasLayer((component as any)[capa]);

    it('la vista Ambos muestra el recorrido y las ventas a la vez', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);

      component.cambiarVista('ambos');
      pedidoVentas(httpMock).flush([venta(1, -33.40, -70.60)]);

      expect(capaVisible('historialLayer')).toBeTrue();
      expect(capaVisible('ventasLayer')).toBeTrue();
      expect(marcadoresDeVentas().length).toBe(1);
    });

    it('de Ambos a Ventas oculta el recorrido sin volver a pedir las ventas', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);
      component.cambiarVista('ambos');
      pedidoVentas(httpMock).flush([venta(1, -33.40, -70.60)]);

      component.cambiarVista('ventas');

      expect(capaVisible('historialLayer')).toBeFalse();
      expect(capaVisible('ventasLayer')).toBeTrue();
      expect(marcadoresDeVentas().length).toBe(1);
      httpMock.expectNone(r => r.url === `${environment.apiUrl}/ventas/posiciones`);
    });

    it('de Ambos a Recorrido oculta las ventas', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);
      component.cambiarVista('ambos');
      pedidoVentas(httpMock).flush([venta(1, -33.40, -70.60)]);

      component.cambiarVista('recorrido');

      expect(capaVisible('historialLayer')).toBeTrue();
      expect(capaVisible('ventasLayer')).toBeFalse();
    });

    it('en la vista Ambos un aviso de venta finalizada también recarga las ventas', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      const ws = TestBed.inject(WSPositionService) as any;
      seleccionarJuan(httpMock);
      component.cambiarVista('ambos');
      pedidoVentas(httpMock).flush([venta(1, -33.40, -70.60)]);

      ws.ventaFinalizadaSubject.next({ codigoVendedor: '001', tipoVendedor: '0', fecha: new Date().toLocaleDateString('en-CA'), ventaId: 102 });
      pedidoVentas(httpMock).flush([venta(1, -33.40, -70.60), venta(2, -33.42, -70.62)]);

      expect(marcadoresDeVentas().length).toBe(2);
    });

    it('el selector ofrece Recorrido, Ventas y Ambos', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);
      fixture.detectChanges();

      const botones = Array.from(fixture.nativeElement.querySelectorAll('.selector-vista button') as NodeListOf<HTMLElement>)
        .map(b => b.textContent!.trim());
      expect(botones).toEqual(['Recorrido', 'Ventas', 'Ambos']);
    });

    it('volver a Recorrido oculta la capa de ventas y muestra la trayectoria', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);
      component.cambiarVista('ventas');
      pedidoVentas(httpMock).flush([venta(1, -33.40, -70.60)]);

      component.cambiarVista('recorrido');

      expect(component.vista()).toBe('recorrido');
      expect((component as any).map.hasLayer((component as any).ventasLayer)).toBeFalse();
      expect((component as any).map.hasLayer((component as any).historialLayer)).toBeTrue();
    });

    it('sin ventas finalizadas en vista Ventas muestra el toast', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);

      component.cambiarVista('ventas');
      pedidoVentas(httpMock).flush([]);

      expect(marcadoresDeVentas().length).toBe(0);
      expect(component.toastMensaje())
        .toBe(`Sin ventas finalizadas el ${new Date().toLocaleDateString('en-CA')} para Juan Perez`);
    });

    it('con ventas finalizadas pero ninguna con GPS avisa cuántas quedaron sin posición', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);

      component.cambiarVista('ventas');
      pedidoVentas(httpMock).flush([venta(1, null, null), venta(2, null, null)]);

      expect(marcadoresDeVentas().length).toBe(0);
      expect(component.toastMensaje())
        .toBe(`2 ventas finalizadas el ${new Date().toLocaleDateString('en-CA')} sin posición GPS para Juan Perez`);
    });

    it('una venta sin los campos de posición en el JSON no rompe el dibujo', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionarJuan(httpMock);
      const sinCampos: any = venta(2, null, null);
      delete sinCampos.finLat;
      delete sinCampos.finLon;

      component.cambiarVista('ventas');
      pedidoVentas(httpMock).flush([venta(1, -33.40, -70.60), sinCampos]);

      expect(marcadoresDeVentas().length).toBe(1);
    });
  });

  it('padronTardio_repintaMarcadoresDeVendedor', () => {
    const httpMock = TestBed.inject(HttpTestingController);
    httpMock.expectOne(`${environment.apiUrl}/posicion`).flush([
      { vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: new Date().toISOString(), latitud: -33.4, longitud: -70.6 }
    ]);
    const marker = (component as any).markers.get('001') as L.Marker;
    const html = () => (marker.getIcon().options as L.DivIconOptions).html as string;
    expect(html()).toContain(colorForVendedor('001_0'));

    httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([{ codigo: '001', tipo: '0', nombre: 'Juan Perez', color: '#112233' }]);

    expect(html()).toContain('fill="#112233"');
    expect(component.vendedores()[0].color).toBe('#112233');
  });

  it('trayectoria_usaColorDelPadron', () => {
    const httpMock = TestBed.inject(HttpTestingController);
    httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([{ codigo: '001', tipo: '0', nombre: 'Juan Perez', color: '#112233' }]);

    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 },
      { id: 2, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:05:00', latitud: -34.00, longitud: -71.00 }
    ]);

    const grupo = (component as any).trayectoriasPorVendedor.get('001_0') as L.LayerGroup;
    const linea = grupo.getLayers().find(c => c instanceof L.Polyline && !(c instanceof L.Marker)) as L.Polyline;
    expect(linea.options.color).toBe('#112233');
  });

  describe('capa Clientes', () => {
    const urlClientes = `${environment.apiUrl}/clientes/posiciones`;
    const cliente = (codigo: string, lat: number, lon: number, razon: string | null = `Cliente ${codigo}`) => ({
      rut: `${codigo}-1`, codigo, razon, direccion: 'Calle 1' as string | null, latitud: lat, longitud: lon, precisionM: 10,
      registradaEn: '2026-12-05T09:59:00', codigoVendedorRegistro: '001', tipoVendedorRegistro: '0'
    });
    const respuesta = (total: number, ...posiciones: ReturnType<typeof cliente>[]) => ({ totalClientes: total, posiciones });
    const pedidosClientes = (httpMock: HttpTestingController) =>
      httpMock.match(r => r.url === urlClientes);
    const marcadoresClientes = (): L.Marker[] =>
      ((component as any).clientesLayer as L.LayerGroup).getLayers() as L.Marker[];
    const seleccionar = (httpMock: HttpTestingController, codigo: string, nombre: string) => {
      component.toggleTrayectoria({ codigo, tipo: '0', nombre });
      httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
        { id: 1, vendedorId: codigo, vendedorCodigo: '0', vendedorNombre: nombre, fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 }
      ]);
    };

    it('alternarClientes_activa_cargaTodosSinContador', () => {
      const httpMock = TestBed.inject(HttpTestingController);

      component.alternarClientes();
      const req = httpMock.expectOne(r => r.url === urlClientes);
      expect(req.request.params.has('codigoVendedor')).toBeFalse();
      req.flush(respuesta(2, cliente('A', -33.4, -70.6), cliente('B', -33.5, -70.7)));

      expect(component.clientesVisibles()).toBeTrue();
      expect(marcadoresClientes().length).toBe(2);
      expect((marcadoresClientes()[0].getIcon().options as L.DivIconOptions).className).toContain('icono-cliente');
      expect(component.contadorClientes()).toBeNull();
      expect((component as any).map.hasLayer((component as any).clientesLayer)).toBeTrue();
    });

    it('el popup del cliente muestra el nombre del vendedor del padrón', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([{ codigo: '001', tipo: '0', nombre: 'Juan Perez' }]);

      component.alternarClientes();
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(1, cliente('A', -33.4, -70.6)));

      const popup = (marcadoresClientes()[0].getPopup()!.getContent() as () => string)();
      expect(popup).toContain('<div>Juan Perez</div>');
    });

    it('clientes_conConsulta_filtraYMuestraContador', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.alternarClientes();
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(1, cliente('A', -33.4, -70.6)));

      seleccionar(httpMock, '001', 'Juan Perez');
      const req = httpMock.expectOne(r => r.url === urlClientes);
      expect(req.request.params.get('codigoVendedor')).toBe('001');
      req.flush(respuesta(5, cliente('A', -33.4, -70.6), cliente('B', -33.5, -70.7)));

      expect(marcadoresClientes().length).toBe(2);
      expect(component.contadorClientes()).toBe('2 de 5 clientes registrados');
    });

    it('clientes_sinConsulta_muestraTodosSinContador', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      seleccionar(httpMock, '001', 'Juan Perez');
      component.alternarClientes();
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(5, cliente('A', -33.4, -70.6)));
      expect(component.contadorClientes()).toBe('1 de 5 clientes registrados');

      component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
      const req = httpMock.expectOne(r => r.url === urlClientes);
      expect(req.request.params.has('codigoVendedor')).toBeFalse();
      req.flush(respuesta(3, cliente('A', -33.4, -70.6), cliente('B', -33.5, -70.7), cliente('C', -33.6, -70.8)));

      expect(marcadoresClientes().length).toBe(3);
      expect(component.contadorClientes()).toBeNull();
    });

    it('clientes_cambioDeVendedor_descartaRespuestaVieja', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.alternarClientes();
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(0));

      seleccionar(httpMock, '001', 'Juan Perez');
      const reqJuan = httpMock.expectOne(r => r.url === urlClientes);
      seleccionar(httpMock, '002', 'Ana Soto');
      const reqAna = httpMock.expectOne(r => r.url === urlClientes);

      reqAna.flush(respuesta(4, cliente('N', -33.5, -70.7)));
      reqJuan.flush(respuesta(9, cliente('V1', -33.4, -70.6), cliente('V2', -33.4, -70.6)));

      expect(marcadoresClientes().length).toBe(1);
      expect(component.contadorClientes()).toBe('1 de 4 clientes registrados');
    });

    it('clientes_razonYDireccionNulas_dibujaLaCapaCompleta', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.alternarClientes();
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(2,
        { ...cliente('A', -33.4, -70.6, null), direccion: null },
        cliente('B', -33.5, -70.7)));

      expect(marcadoresClientes().length).toBe(2);
      expect(marcadoresClientes()[0].options.title).toBe('A');
    });

    describe('color del pin', () => {
      const colorDelPin = (m: L.Marker) => (m.getIcon().options as L.DivIconOptions).html as string;
      const conVendedor = (codigo: string, v: string | null) =>
        ({ ...cliente(codigo, -33.4, -70.6), codigoVendedorCliente: v });

      it('colorCliente_segunSuVendedor', () => {
        const httpMock = TestBed.inject(HttpTestingController);
        httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([{ codigo: '005', tipo: '0', nombre: 'Ana', color: '#112233' }]);
        component.alternarClientes();
        httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(1, conVendedor('A', '005') as any));
        expect(colorDelPin(marcadoresClientes()[0])).toContain('fill="#112233"');
      });

      it('colorCliente_vendedorDesconocido_automatico', () => {
        const httpMock = TestBed.inject(HttpTestingController);
        httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([]);
        component.alternarClientes();
        httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(1, conVendedor('A', '777') as any));
        expect(colorDelPin(marcadoresClientes()[0])).toContain(`fill="${colorForVendedor('777_0')}"`);
      });

      it('colorCliente_sinVendedor_azul', () => {
        const httpMock = TestBed.inject(HttpTestingController);
        httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([]);
        component.alternarClientes();
        httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(2, conVendedor('A', null) as any, cliente('B', -33.5, -70.7)));
        marcadoresClientes().forEach(m => expect(colorDelPin(m)).toContain(`fill="${COLOR_CLIENTE}"`));
      });

      it('padronTardio_repintaLosClientes', () => {
        const httpMock = TestBed.inject(HttpTestingController);
        component.alternarClientes();
        httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(1, conVendedor('A', '005') as any));
        httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([{ codigo: '005', tipo: '0', nombre: 'Ana', color: '#112233' }]);
        expect(colorDelPin(marcadoresClientes()[0])).toContain('fill="#112233"');
      });
    });

    it('popupCliente_seEvaluaAlAbrir_conElPadronQueLlegoTarde', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.alternarClientes();
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(1, cliente('A', -33.4, -70.6)));
      const contenido = () => (marcadoresClientes()[0].getPopup()!.getContent() as () => string)();
      expect(contenido()).toContain('<div>001</div>');

      httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([{ codigo: '001', tipo: '0', nombre: 'Juan Perez' }]);

      expect(contenido()).toContain('<div>Juan Perez</div>');
    });

    it('clientes_alElegirVendedor_noAjustaLaVista', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.alternarClientes();
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(1, cliente('A', -33.4, -70.6)));
      const fit = spyOn((component as any).map, 'fitBounds').and.callThrough();

      seleccionar(httpMock, '001', 'Juan Perez');
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(1, cliente('A', -33.4, -70.6)));
      expect(fit.calls.count()).toBe(1); // solo el de la trayectoria

      fit.calls.reset();
      component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(1, cliente('A', -33.4, -70.6)));
      expect(fit).toHaveBeenCalled(); // al cerrar la consulta sí ajusta a los clientes
    });

    it('clientes_cambioSoloDeDia_noRecarga', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.alternarClientes();
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(0));
      seleccionar(httpMock, '001', 'Juan Perez');
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(1, cliente('A', -33.4, -70.6)));

      component.abrirHistorial({ vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez' } as any);
      httpMock.match(r => r.url.includes('/posicion/historico/resumen') || r.url.includes('resumen'));
      component.seleccionarFechaHistorial('2026-07-20');
      httpMock.match(r => r.url === `${environment.apiUrl}/posicion/historico`);

      expect(pedidosClientes(httpMock).length).toBe(0);
      expect(marcadoresClientes().length).toBe(1);
    });

    it('clientes_error_muestraToast', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.alternarClientes();
      httpMock.expectOne(r => r.url === urlClientes).flush('x', { status: 500, statusText: 'Error' });

      expect(component.toastMensaje()).toBe('No se pudo obtener los clientes');
    });

    it('clientes_errorEnRecarga_limpiaCapaYContador', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.alternarClientes();
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(5, cliente('A', -33.4, -70.6)));

      seleccionar(httpMock, '001', 'Juan Perez');
      httpMock.expectOne(r => r.url === urlClientes).flush('x', { status: 500, statusText: 'Error' });

      expect(marcadoresClientes().length).toBe(0);
      expect(component.contadorClientes()).toBeNull();
      expect(component.toastMensaje()).toBe('No se pudo obtener los clientes');
    });

    it('clientes_vacio_muestraToast', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.alternarClientes();
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(0));

      expect(component.toastMensaje()).toBe('Ningún cliente con ubicación registrada');
    });

    it('desactivar la capa la oculta y descarta una respuesta pendiente', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.alternarClientes();
      const req = httpMock.expectOne(r => r.url === urlClientes);
      component.alternarClientes();
      req.flush(respuesta(1, cliente('A', -33.4, -70.6)));

      expect(component.clientesVisibles()).toBeFalse();
      expect(marcadoresClientes().length).toBe(0);
      expect((component as any).map.hasLayer((component as any).clientesLayer)).toBeFalse();
      pedidosClientes(httpMock);
    });

    it('el contador role=status vive siempre en el DOM y solo cambia su texto', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      const el = () => fixture.nativeElement.querySelector('.contador-clientes[role="status"]') as HTMLElement;
      fixture.detectChanges();
      expect(el()).toBeTruthy();
      expect(el().textContent!.trim()).toBe('');

      seleccionar(httpMock, '001', 'Juan Perez');
      component.alternarClientes();
      httpMock.expectOne(r => r.url === urlClientes).flush(respuesta(5, cliente('A', -33.4, -70.6)));
      fixture.detectChanges();
      expect(el().textContent!.trim()).toBe('1 de 5 clientes registrados');
    });

    it('el botón Clientes va bajo el zoom, está disponible sin consulta y lleva aria-pressed', () => {
      const boton: HTMLButtonElement = fixture.nativeElement.querySelector('.leaflet-top.leaflet-left .herramientas-mapa button[aria-label="Clientes"]');
      expect(boton).toBeTruthy();
      expect(boton.getAttribute('title')).toBe('Clientes');
      expect(boton.querySelector('.fa-user')).toBeTruthy();
      expect(boton.getAttribute('aria-pressed')).toBe('false');
      expect(boton.tabIndex).toBeGreaterThanOrEqual(0);

      boton.click();
      fixture.detectChanges();
      expect(boton.getAttribute('aria-pressed')).toBe('true');
      TestBed.inject(HttpTestingController).match(r => r.url === urlClientes);
    });

    it('la barra del zoom queda con +, −, Clientes, Territorio, Reporte y Simbología en ese orden', () => {
      const esquina: HTMLElement = fixture.nativeElement.querySelector('.leaflet-top.leaflet-left');
      const titulos = Array.from(esquina.querySelectorAll('a, button')).map(b => b.getAttribute('title'));
      expect(titulos).toEqual(['Acercar', 'Alejar', 'Clientes', 'Territorio', 'Reporte de ubicaciones', 'Simbología']);
    });

    it('el botón de impresora abre el reporte de ubicaciones', () => {
      const abrir = spyOn(component, 'abrirReporte').and.resolveTo();
      const boton: HTMLButtonElement = fixture.nativeElement.querySelector('.herramientas-mapa button[aria-label="Reporte de ubicaciones"]');
      expect(boton.querySelector('.fa-print')).toBeTruthy();
      boton.click();
      expect(abrir).toHaveBeenCalledTimes(1);
    });
  });

  describe('ventas lejos del cliente', () => {
    const ventaCon = (extra: object) => ({
      numero: 1, ventaId: 101, nombreCliente: 'Cliente 1',
      inicioHora: '2026-11-21T09:00:00', finHora: '2026-11-21T09:20:00',
      finLat: -33.40, finLon: -70.60, tiempoTotalMinutos: 20, reaperturas: 0, total: 11900, ...extra
    });
    const cargar = (ventas: object[]): L.Marker[] => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
      httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([]);
      component.cambiarVista('ventas');
      httpMock.expectOne(r => r.url === `${environment.apiUrl}/ventas/posiciones`).flush(ventas);
      return ((component as any).ventasLayer as L.LayerGroup).getLayers() as L.Marker[];
    };

    it('ventaLejos_cambiaDeForma_noDeColor', () => {
      const [lejos] = cargar([ventaCon({ distanciaClienteMetros: 900, lejosDelCliente: true })]);
      const html = (lejos.options.icon as L.DivIcon).options.html as string;
      expect(html).toContain('venta-badge-lejos');
      expect(html).toContain(colorForVendedor('001_0'));
      expect(html).not.toContain('#dc3545');
    });

    it('ventaCerca_circuloConElColorDelVendedor', () => {
      const [cerca] = cargar([ventaCon({ distanciaClienteMetros: 20, lejosDelCliente: false })]);
      const html = (cerca.options.icon as L.DivIcon).options.html as string;
      expect(html).not.toContain('venta-badge-lejos');
      expect(html).toContain(colorForVendedor('001_0'));
      expect(html).not.toContain('#8e44ad');
    });

    it('ventas_usanElColorElegidoDelPadron', () => {
      (component as any).padronVendedores = [{ codigo: '001', tipo: '0', nombre: 'Juan Perez', color: '#123456' }];
      const [m] = cargar([ventaCon({})]);
      expect((m.options.icon as L.DivIcon).options.html as string).toContain('#123456');
    });

    it('popupVenta_muestraDistancia', () => {
      const [m] = cargar([ventaCon({ distanciaClienteMetros: 350, lejosDelCliente: false })]);
      expect((m.getPopup()!.getContent() as HTMLElement).innerHTML).toContain('A 350 m del cliente');
    });

    it('popupVenta_sinDistancia_avisaSinUbicacion', () => {
      const [m] = cargar([ventaCon({})]);
      expect((m.getPopup()!.getContent() as HTMLElement).innerHTML).toContain('Cliente sin ubicación registrada');
    });
  });

  it('el panel de tramos recibe la fecha del recorrido consultado', () => {
    const httpMock = TestBed.inject(HttpTestingController);
    component.toggleTrayectoria({ codigo: '001', tipo: '0', nombre: 'Juan Perez' });
    httpMock.expectOne(`${environment.apiUrl}/posicion/historico`).flush([
      { id: 1, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:00:00', latitud: -33.40, longitud: -70.60 },
      { id: 2, vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', fechaHora: '2026-07-26T09:05:00', latitud: -33.41, longitud: -70.61 }
    ]);
    fixture.detectChanges();

    const titulo = fixture.nativeElement.querySelector('app-tramos-table .tramos-table__titulo').textContent;
    const [a, m, d] = new Date().toLocaleDateString('en-CA').split('-');
    expect(titulo).toContain(`${d}/${m}/${a}`);
  });

  describe('capa Territorio', () => {
    const urlTerritorio = `${environment.apiUrl}/territorio`;
    const geo = {
      type: 'FeatureCollection',
      features: [{
        type: 'Feature', properties: { comuna: 'Papudo' },
        geometry: { type: 'Polygon', coordinates: [[[-71.5, -32.6], [-71.3, -32.6], [-71.3, -32.4], [-71.5, -32.4], [-71.5, -32.6]]] },
      }],
    };
    const territorio = {
      comunas: [{ comuna: 'Papudo', clientes: 121, reparto: [
        { codigoVendedor: '002', clientes: 98, rutas: [{ codigo: '002', descripcion: 'PAPUDO', clientes: 98 }] },
        { codigoVendedor: '012', clientes: 23, rutas: [{ codigo: '001', descripcion: 'LA LIGUA', clientes: 23 }] },
      ] }],
      sinComuna: { clientes: 0, ciudades: [] },
    };
    const capa = () => (component as any).territorio;
    const rellenos = (): L.Path[] => capa().relleno.getLayers().flatMap((l: any) => l.getLayers ? l.getLayers() : [l]);
    const responder = (httpMock: HttpTestingController) => {
      httpMock.expectOne(URL_COMUNAS).flush(geo);
      httpMock.expectOne(urlTerritorio).flush(territorio);
    };
    const padron = (httpMock: HttpTestingController) =>
      httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([{ codigo: '002', tipo: '0', nombre: 'Cristian Pavez', color: '#4ad926' }]);
    // Secuencia de un clic real en Leaflet: preclick del mapa, click de la capa y click del mapa.
    const clicEnPapudo = () => {
      const map: L.Map = (component as any).map;
      const latlng = L.latLng(-32.5, -71.4);
      map.fire('preclick', { latlng });
      rellenos()[0].fire('click', { latlng });
      map.fire('click', { latlng });
    };
    const clicEnMapaFuera = () => {
      const map: L.Map = (component as any).map;
      const latlng = L.latLng(-33.9, -70.1);
      map.fire('preclick', { latlng });
      map.fire('click', { latlng });
    };

    it('alternarTerritorio_activa_dibujaComunasConColorDelPadron', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      padron(httpMock);

      component.alternarTerritorio();
      responder(httpMock);

      expect(component.territorioVisible()).toBeTrue();
      expect(rellenos().length).toBe(1);
      expect(rellenos()[0].options.fillColor).toBe('#4ad926');
    });

    it('padronTardio_repintaComunas', () => {
      const httpMock = TestBed.inject(HttpTestingController);

      component.alternarTerritorio();
      responder(httpMock);
      expect(rellenos()[0].options.fillColor).toBe(colorForVendedor('002_0'));

      padron(httpMock);

      expect(rellenos()[0].options.fillColor).toBe('#4ad926');
    });

    it('apagarConRespuestaEnCamino_descarta', () => {
      const httpMock = TestBed.inject(HttpTestingController);

      component.alternarTerritorio();
      component.alternarTerritorio();
      httpMock.match(URL_COMUNAS).forEach(r => r.flush(geo));
      httpMock.match(urlTerritorio).forEach(r => r.flush(territorio));

      expect(component.territorioVisible()).toBeFalse();
      expect(rellenos().length).toBe(0);
    });

    it('errorDelEndpoint_muestraToast', () => {
      const httpMock = TestBed.inject(HttpTestingController);

      component.alternarTerritorio();
      httpMock.expectOne(URL_COMUNAS).flush(geo);
      httpMock.expectOne(urlTerritorio).flush('falla', { status: 500, statusText: 'Error' });

      expect(component.toastMensaje()).toBe('No se pudo obtener el territorio');
      expect(rellenos().length).toBe(0);
    });

    it('clicEnComuna_seleccionaYAbrePopup', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      padron(httpMock);
      component.alternarTerritorio();
      responder(httpMock);

      clicEnPapudo();

      expect(capa().seleccionada).toBe('Papudo');
      expect(capa().resalte.getLayers().length).toBeGreaterThan(0);
      const popup = (component as any).map.getContainer().querySelector('.leaflet-popup-content');
      expect(popup?.textContent).toContain('Cubre (81%)');
      expect(popup?.textContent).toContain('Cristian Pavez');
      expect(popup?.textContent).toContain('LA LIGUA');
    });

    it('clicDeNuevo_oCerrarPopup_deselecciona', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.alternarTerritorio();
      responder(httpMock);

      clicEnPapudo();
      const popup: L.Popup = capa().popup;
      clicEnPapudo();
      expect(capa().seleccionada).toBeNull();
      expect(popup.isOpen()).toBeFalse();

      clicEnPapudo();
      (component as any).map.closePopup();
      expect(capa().seleccionada).toBeNull();

      clicEnPapudo();
      clicEnMapaFuera();
      expect(capa().seleccionada).toBeNull();
    });

    it('rellenoDebajoDelRecorrido_enSuPropioPane', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.alternarTerritorio();
      responder(httpMock);

      const map: L.Map = (component as any).map;
      expect(rellenos()[0].options.pane).toBe('territorioRelleno');
      expect(map.getPane('territorioRelleno')!.style.zIndex).toBe('350');
    });

    it('apagarConSeleccion_limpiaTodo', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.alternarTerritorio();
      responder(httpMock);
      clicEnPapudo();
      const popup: L.Popup = capa().popup;
      expect(popup.isOpen()).toBeTrue();

      component.alternarTerritorio();

      expect(capa().seleccionada).toBeNull();
      // Leaflet saca la tarjeta del DOM 200 ms después (animación de desvanecido); lo que importa es que se cerró.
      expect(popup.isOpen()).toBeFalse();
      expect(capa().resalte.getLayers().length).toBe(0);
      expect(capa().lineas.getLayers().length).toBe(0);
      expect(capa().exterior.getLayers().length).toBe(0);
      expect(rellenos().length).toBe(0);
    });

    it('panesDelTerritorio_noCapturanMouse', () => {
      const map: L.Map = (component as any).map;
      [['territorioLineas', '450'], ['territorioResalte', '460'], ['territorioExterior', '470']].forEach(([pane, z]) => {
        expect(map.getPane(pane)!.style.pointerEvents).toBe('none');
        expect(map.getPane(pane)!.style.zIndex).toBe(z);
      });
    });

    it('boton_Territorio_reflejaEstado', () => {
      const boton: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-label="Territorio"]');
      expect(boton.getAttribute('aria-pressed')).toBe('false');
      boton.click();
      fixture.detectChanges();
      expect(boton.getAttribute('aria-pressed')).toBe('true');
    });
  });

  describe('vista inicial', () => {
    const geo = {
      type: 'FeatureCollection',
      features: [{
        type: 'Feature', properties: { comuna: 'Papudo' },
        geometry: { type: 'Polygon', coordinates: [[[-71.5, -32.6], [-71.3, -32.6], [-71.3, -32.4], [-71.5, -32.4], [-71.5, -32.6]]] },
      }],
    };
    const territorio = {
      comunas: [{ comuna: 'Papudo', clientes: 121, reparto: [{ codigoVendedor: '002', clientes: 121, rutas: [] }] }],
      sinComuna: { clientes: 0, ciudades: [] },
    };
    const crear = () => {
      const otro = TestBed.createComponent(MapaComponent);
      otro.detectChanges();
      return otro.componentInstance as any;
    };

    it('primeraVez_sinVistaGuardada_encuadraElTerritorioYLoGuarda', () => {
      localStorage.removeItem(CLAVE_VISTA_MAPA);
      const httpMock = TestBed.inject(HttpTestingController);
      const nuevo = crear();

      httpMock.expectOne(URL_COMUNAS).flush(geo);
      httpMock.expectOne(`${environment.apiUrl}/territorio`).flush(territorio);

      const centro: L.LatLng = nuevo.map.getCenter();
      expect(centro.lat).toBeCloseTo(-32.5, 1);
      expect(centro.lng).toBeCloseTo(-71.4, 1);
      expect(nuevo.territorioVisible()).toBeFalse();
      const guardada = JSON.parse(localStorage.getItem(CLAVE_VISTA_MAPA)!);
      expect(guardada.lat).toBeCloseTo(-32.5, 1);
      expect(guardada.zoom).toBe(nuevo.map.getZoom());
    });

    it('conVistaGuardada_parteDondeQuedoYNoPideElTerritorio', () => {
      localStorage.setItem(CLAVE_VISTA_MAPA, JSON.stringify({ lat: -33.05, lng: -71.6, zoom: 13 }));
      const httpMock = TestBed.inject(HttpTestingController);
      const nuevo = crear();

      const centro: L.LatLng = nuevo.map.getCenter();
      expect(centro.lat).toBeCloseTo(-33.05, 5);
      expect(centro.lng).toBeCloseTo(-71.6, 5);
      expect(nuevo.map.getZoom()).toBe(13);
      httpMock.expectNone(`${environment.apiUrl}/territorio`);
    });

    it('alMoverElMapa_guardaCentroYZoom', () => {
      (component as any).map.setView([-32.8, -71.2], 12);

      expect(JSON.parse(localStorage.getItem(CLAVE_VISTA_MAPA)!)).toEqual({ lat: -32.8, lng: -71.2, zoom: 12 });
    });

    it('lasPosicionesIniciales_noMuevenElMapa', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      httpMock.expectOne(`${environment.apiUrl}/posicion`).flush([
        { vendedorId: '001', vendedorCodigo: '0', vendedorNombre: 'Juan Perez', latitud: -34.0, longitud: -71.0, fechaHora: new Date().toISOString() },
      ]);

      const centro: L.LatLng = (component as any).map.getCenter();
      expect(centro.lat).toBeCloseTo(MAPA_CONFIG.defaultCenter.lat, 5);
      expect(centro.lng).toBeCloseTo(MAPA_CONFIG.defaultCenter.lng, 5);
    });
  });
});
