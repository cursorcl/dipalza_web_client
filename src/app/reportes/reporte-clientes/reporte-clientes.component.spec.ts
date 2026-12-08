import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap';
import { VentasClienteDialogComponent } from '../ventas-cliente-dialog/ventas-cliente-dialog.component';
import { ApplicationRef } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ReporteClientesComponent } from './reporte-clientes.component';
import { ReporteClientesService } from '../reporte-clientes.service';
import { VendedorService } from 'app/mapa/vendedor.service';
import { RutasConduccionService } from 'app/rutas-conduccion/rutas-conduccion.service';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { VendedorDTO } from 'app/mapa/models/model';
import { colorVendedor } from 'app/mapa/vendor-color';
import { Observable } from 'rxjs';
import { ReporteClientesMes, SerieMensualVendedor } from '../models/reporte-clientes.models';

const vacio: ReporteClientesMes = { mes: '2026-12', cantidadClientes: 0, cantidadVentas: 0, total: 0, vendedores: [] };

const conDatos: ReporteClientesMes = {
  mes: '2026-12', cantidadClientes: 2, cantidadVentas: 3, total: 123456,
  vendedores: [{
    codigoVendedor: '03', tipoVendedor: 'V', nombreVendedor: 'Juan Pérez', cantidadClientes: 2, cantidadVentas: 3, total: 123456,
    clientes: [
      { codigo: 'A', rut: '1-1', razon: 'Ana', cantidadVentas: 2, total: 100000, ventas: [{ id: 1, fecha: '2026-12-01', monto: 60000 }, { id: 2, fecha: '2026-12-02', monto: 40000 }] },
      { codigo: 'B', rut: '2-2', razon: 'Beto', cantidadVentas: 1, total: 23456, ventas: [{ id: 3, fecha: '2026-12-03', monto: 23456 }] }
    ]
  }]
};

describe('ReporteClientesComponent', () => {
  let fixture: ComponentFixture<ReporteClientesComponent>;
  let servicio: jasmine.SpyObj<ReporteClientesService>;
  let servicioMensual: Observable<SerieMensualVendedor[]>;

  beforeEach(() => {
    servicioMensual = of([]);
  });

  function crear(respuesta: ReporteClientesMes, vendedores: VendedorDTO[] = [{ codigo: '03', tipo: 'V', nombre: 'Juan Pérez' }]) {
    servicio = jasmine.createSpyObj('ReporteClientesService', ['mes', 'mensual']);
    servicio.mes.and.returnValue(of(respuesta));
    servicio.mensual.and.returnValue(servicioMensual);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideCharts(withDefaultRegisterables()),
        { provide: ReporteClientesService, useValue: servicio },
        { provide: VendedorService, useValue: { getVendedores: () => of(vendedores) } },
        { provide: RutasConduccionService, useValue: { listarRutas: () => of([{ codigo: 'R1', descripcion: 'Ruta Sur' }]) } }
      ]
    });
    fixture = TestBed.createComponent(ReporteClientesComponent);
    fixture.detectChanges();
  }

  function texto(): string {
    return fixture.nativeElement.textContent as string;
  }

  it('alIniciar_pideElMesActual', () => {
    crear(vacio);
    const mes = new Date().toISOString().slice(0, 7);
    const llamada = servicio.mes.calls.first().args[0];
    expect(llamada.mes).toMatch(/^\d{4}-\d{2}$/);
    expect(llamada.mes.length).toBe(7);
    expect(mes.length).toBe(7);
  });

  it('alCambiarVendedorYRuta_vuelveAPedirConEsosFiltros', () => {
    crear(vacio);
    const c = fixture.componentInstance;
    c.vendedor = '03';
    c.alCambiarFiltro();
    c.ruta = 'R1';
    c.alCambiarFiltro();
    expect(servicio.mes.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ vendedor: '03', ruta: 'R1' }));
  });

  it('alEscribirCliente_enviaElFiltroTrasDebounceDe400ms', fakeAsync(() => {
    crear(vacio);
    const n = servicio.mes.calls.count();
    fixture.componentInstance.alEscribirCliente('ana');
    tick(399);
    expect(servicio.mes.calls.count()).toBe(n);
    tick(1);
    expect(servicio.mes.calls.mostRecent().args[0].cliente).toBe('ana');
  }));

  it('conDatos_muestraElVendedorUnaVezConSusTotalesYElTotalDelMes', () => {
    crear(conDatos);
    const t = texto();
    expect(t.match(/Juan Pérez/g)!.length).toBe(2); // una en el combo de filtro y una en el encabezado
    expect(fixture.nativeElement.querySelectorAll('.encabezado-vendedor').length).toBe(1);
    const enc = fixture.nativeElement.querySelector('.encabezado-vendedor').textContent as string;
    expect(enc).toContain('2 clientes');
    expect(enc).toContain('3 ventas');
    expect(enc).toContain('$ 123.456');
    expect(fixture.nativeElement.querySelector('.total-mes').textContent).toContain('$ 123.456');
  });

  it('noMuestraColumnaNiTextoDeRuta_enLaTabla', () => {
    crear(conDatos);
    const tablas = fixture.nativeElement.querySelector('.resultado').textContent as string;
    expect(tablas.toLowerCase()).not.toContain('ruta');
  });

  it('pestanaMes_noTieneBuscadorLocal', () => {
    crear(conDatos);
    expect(fixture.nativeElement.querySelector('#buscar')).toBeNull();
    expect(texto()).not.toContain('Buscar:');
  });

  it('conRespuestaVacia_muestraMensajeSinVentas', () => {
    crear(vacio);
    expect(texto()).toContain('Sin ventas para los filtros seleccionados');
  });

  it('elOjo_abreUnDialogoConLasVentasDelCliente', () => {
    crear(conDatos);
    const modal = TestBed.inject(NgbModal);
    const dialogo = {} as VentasClienteDialogComponent;
    spyOn(modal, 'open').and.returnValue({ componentInstance: dialogo } as NgbModalRef);
    (fixture.nativeElement.querySelector('.tblViewBtn') as HTMLButtonElement).click();
    expect(modal.open).toHaveBeenCalledWith(VentasClienteDialogComponent, jasmine.any(Object));
    expect(dialogo.cliente).toBe(conDatos.vendedores[0].clientes[0]);
    expect(dialogo.vendedor).toBe('03 · Juan Pérez');
    expect(dialogo.mes).toBe('2026-12');
    expect(fixture.nativeElement.querySelector('.datatable-row-detail')).toBeNull();
  });

  it('exportar_esUnBotonEnLaFilaDeFiltros', () => {
    crear(conDatos);
    const boton = fixture.nativeElement.querySelector('#exportarPdf') as HTMLButtonElement;
    expect(boton.textContent!.trim()).toBe('Exportar');
    expect(boton.closest('.row')!.querySelector('#filtroCliente')).not.toBeNull();
    expect(boton.disabled).toBeFalse();
  });

  it('vendedoresConElMismoCodigo_aparecenUnaSolaVezOrdenadosPorNombre', () => {
    crear(vacio, [
      { codigo: '010', tipo: '1', nombre: 'JORGE ZAMORA' },
      { codigo: '002', tipo: '0', nombre: 'CRISTIAN PAVEZ' },
      { codigo: '002 ', tipo: '1', nombre: 'CRISTIAN PAVEZ' },
      { codigo: '010', tipo: '0', nombre: 'JORGE ZAMORA' },
      { codigo: '005', tipo: '0', nombre: 'Inactivo', activo: false }
    ]);
    const c = fixture.componentInstance;
    expect(c.vendedores.map(v => v.codigo)).toEqual(['002', '010']);
    expect(c.vendedores[1].tipo).toBe('0');
    const opciones = fixture.nativeElement.querySelectorAll('#filtroVendedor option');
    expect(opciones.length).toBe(3); // Todos + 2
  });

  it('conMesVacio_noConsultaYMuestraSeleccioneUnMes', () => {
    crear(vacio);
    const n = servicio.mes.calls.count();
    const c = fixture.componentInstance;
    c.mes = '';
    c.alCambiarFiltro();
    fixture.detectChanges();
    expect(servicio.mes.calls.count()).toBe(n);
    expect(texto()).toContain('Seleccione un mes');
    expect(c.cargando).toBeFalse();
  });

  it('puedeExportar_esFalsoMientrasCarga', () => {
    crear(conDatos);
    const c = fixture.componentInstance;
    expect(c.puedeExportar).toBeTrue();
    c.cargando = true;
    expect(c.puedeExportar).toBeFalse();
  });

  it('conNombreOrazonNulos_noMuestraNull', () => {
    const conNulos: ReporteClientesMes = {
      ...conDatos,
      vendedores: [{
        ...conDatos.vendedores[0], nombreVendedor: null,
        clientes: [{ ...conDatos.vendedores[0].clientes[0], razon: null }]
      }]
    };
    crear(conNulos);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.encabezado-vendedor .vendedor-nombre').textContent.trim()).toBe('03');
    expect(texto()).not.toContain('null');
  });

  it('alVolverALaPestana_losFiltrosDeTextoConservanSuValor', () => {
    crear(conDatos);
    const c = fixture.componentInstance;
    c.alEscribirCliente('ana');
    c.activa = 2;
    fixture.detectChanges();
    c.activa = 1;
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('#filtroCliente') as HTMLInputElement).value).toBe('ana');
  });

  describe('evolucion mensual', () => {
    const dosVendedores: VendedorDTO[] = [
      { codigo: '03', tipo: 'V', nombre: 'Juan Pérez', color: '#112233' },
      { codigo: '05', tipo: 'V', nombre: 'Ana Soto' }
    ];
    const series: SerieMensualVendedor[] = [
      { codigoVendedor: '05', tipoVendedor: 'V', nombreVendedor: 'Ana Soto', puntos: [{ mes: '2026-12', cartera: 10, atendidos: 4 }] },
      { codigoVendedor: '03', tipoVendedor: 'V', nombreVendedor: 'Juan Pérez', puntos: [{ mes: '2026-12', cartera: null, atendidos: 2 }] },
      { codigoVendedor: '099', tipoVendedor: '0', nombreVendedor: 'Inactivo', puntos: [{ mes: '2026-12', cartera: 3, atendidos: 1 }] }
    ];

    function crearConSeries(respuesta: SerieMensualVendedor[] = series) {
      servicioMensual = of(respuesta);
      crear(vacio, dosVendedores);
      const c = fixture.componentInstance;
      c.activa = 2;
      fixture.detectChanges();
      return c;
    }

    function color(c: ReporteClientesComponent, i: number): unknown {
      return (c.configMensual!.data.datasets[i] as { borderColor?: unknown }).borderColor;
    }

    it('porDefecto_pide12MesesHastaElMesActual', () => {
      jasmine.clock().install();
      try {
        jasmine.clock().mockDate(new Date(2026, 11, 10, 15, 0));
        crear(vacio);
        expect(servicio.mensual.calls.mostRecent().args).toEqual(['2026-01', '2026-12']);
      } finally {
        jasmine.clock().uninstall();
      }
    });

    it('opcionesDeRango_3_6_12_18_24_yCruzaElAnio', () => {
      jasmine.clock().install();
      try {
        jasmine.clock().mockDate(new Date(2026, 11, 10, 15, 0));
        crear(vacio);
        const c = fixture.componentInstance;
        expect(c.opcionesMeses).toEqual([3, 6, 12, 18, 24]);
        c.meses = 3;
        c.alCambiarMensual();
        expect(servicio.mensual.calls.mostRecent().args).toEqual(['2026-10', '2026-12']);
        c.meses = 18;
        c.alCambiarMensual();
        expect(servicio.mensual.calls.mostRecent().args).toEqual(['2025-07', '2026-12']);
        c.meses = 24;
        c.alCambiarMensual();
        expect(servicio.mensual.calls.mostRecent().args).toEqual(['2025-01', '2026-12']);
        c.meses = 6;
        c.alCambiarMensual();
        expect(servicio.mensual.calls.mostRecent().args).toEqual(['2026-07', '2026-12']);
      } finally {
        jasmine.clock().uninstall();
      }
    });

    it('unaSerieDeBarrasPorVendedorConAtendidosEnSuColor', () => {
      const c = crearConSeries();
      expect(c.configMensual?.type).toBe('bar');
      expect(c.configMensual?.data.datasets.length).toBe(3);
      expect(c.seriesMensual.map(s => s.codigoVendedor)).toEqual(['05', '03', '099']);
      expect((c.configMensual!.data.datasets[0] as any).backgroundColor).toBe(colorVendedor(dosVendedores, '05', 'V'));
      expect((c.configMensual!.data.datasets[1] as any).backgroundColor).toBe('#112233');
      expect(fixture.nativeElement.querySelector('canvas')).not.toBeNull();
    });

    it('vendedorQueNoEstaEnElPadron_usaElColorAutomatico', () => {
      const c = crearConSeries();
      expect(color(c, 2)).toBe(colorVendedor(dosVendedores, '099', '0'));
    });

    it('alVolverALaPestana_conservaElRango', () => {
      const c = crearConSeries();
      c.meses = 24;
      c.alCambiarMensual();
      c.activa = 1;
      fixture.detectChanges();
      c.activa = 2;
      fixture.detectChanges();
      expect(c.meses).toBe(24);
      expect(fixture.nativeElement.querySelector('canvas')).not.toBeNull();
    });

    it('sinSeries_muestraMensajeYNoGrafico', () => {
      crearConSeries([]);
      expect(fixture.nativeElement.querySelector('canvas')).toBeNull();
      expect(texto()).toContain('Sin clientes atendidos en el rango.');
    });

    it('elIconoInfo_existeAunqueFalleLaCarga', () => {
      servicioMensual = throwError(() => new Error('x'));
      crear(vacio, dosVendedores);
      const c = fixture.componentInstance;
      c.activa = 2;
      fixture.detectChanges();
      expect(c.configMensual).toBeNull();
      expect(texto()).toContain('No se pudo cargar la evolución mensual.');
      expect(fixture.nativeElement.querySelector('[aria-label="Colores de los vendedores"]')).not.toBeNull();
    });

    it('elIconoInfo_listaLosVendedoresDelGraficoConSuColor', () => {
      crearConSeries();
      const info = fixture.nativeElement.querySelector('[aria-label="Colores de los vendedores"]') as HTMLElement;
      info.click();
      fixture.detectChanges();
      TestBed.inject(ApplicationRef).tick();
      const popover = document.querySelector('ngb-popover-window') as HTMLElement;
      expect(popover).not.toBeNull();
      expect(popover.textContent).toContain('05 · Ana Soto');
      expect(popover.textContent).toContain('03 · Juan Pérez');
      expect(popover.textContent).toContain('099 · Inactivo');
      expect(popover.querySelector('small')).toBeNull();
      expect(popover.querySelectorAll('.muestra-color').length).toBe(3);
      expect((popover.querySelectorAll('.muestra-color')[1] as HTMLElement).style.backgroundColor).toBe('rgb(17, 34, 51)');
    });

    it('vendedoresSinAtendidos_noAparecenNiEnElGraficoNiEnLaLeyenda', () => {
      const c = crearConSeries([...series,
        { codigoVendedor: '003', tipoVendedor: '0', nombreVendedor: 'Oficina', puntos: [{ mes: '2026-12', cartera: 48, atendidos: 0 }] }]);
      expect(c.configMensual?.data.datasets.length).toBe(3);
      expect(c.itemsLeyenda.map(i => i.codigo)).not.toContain('003');
    });

    it('mostrarCartera_apilaLaCarteraSinVolverAPedirDatos', () => {
      const c = crearConSeries();
      const llamadas = servicio.mensual.calls.count();
      const boton = fixture.nativeElement.querySelector('#mensualCartera') as HTMLButtonElement;
      expect(boton.getAttribute('aria-pressed')).toBe('false');
      expect(boton.classList).toContain('btn-outline-primary');
      boton.click();
      fixture.detectChanges();
      expect(c.mostrarCartera).toBeTrue();
      expect(boton.getAttribute('aria-pressed')).toBe('true');
      expect(boton.classList).toContain('btn-primary');
      expect(c.configMensual?.data.datasets.length).toBe(6);
      expect(servicio.mensual.calls.count()).toBe(llamadas);
      boton.click();
      fixture.detectChanges();
      expect(c.configMensual?.data.datasets.length).toBe(3);
    });

    it('mostrarCartera_seMantieneAlCambiarElRango', () => {
      const c = crearConSeries();
      c.mostrarCartera = true;
      c.alCambiarCartera();
      c.meses = 6;
      c.alCambiarMensual();
      expect(c.configMensual?.data.datasets.length).toBe(6);
    });

    it('elGraficoOcupaElAltoDisponibleConUnMinimo', fakeAsync(() => {
      const c = crearConSeries();
      tick();
      fixture.detectChanges();
      const cont = fixture.nativeElement.querySelector('.contenedor-grafico') as HTMLElement;
      const esperado = Math.max(320, Math.floor(window.innerHeight - cont.getBoundingClientRect().top - 48));
      expect(c.altoGrafico).toBe(esperado);
      expect(cont.style.height).toBe(`${esperado}px`);
    }));

    it('sinSeries_laLeyendaUsaElPadron', () => {
      const c = crearConSeries([]);
      expect(c.itemsLeyenda.map(i => i.nombre)).toEqual(['05 · Ana Soto', '03 · Juan Pérez']);
    });
  });
});
