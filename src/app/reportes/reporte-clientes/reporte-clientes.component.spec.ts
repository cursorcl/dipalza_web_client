import { By } from '@angular/platform-browser';
import { DatatableComponent } from '@swimlane/ngx-datatable';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ReporteClientesComponent } from './reporte-clientes.component';
import { ReporteClientesService } from '../reporte-clientes.service';
import { VendedorService } from 'app/mapa/vendedor.service';
import { RutasConduccionService } from 'app/rutas-conduccion/rutas-conduccion.service';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { VendedorDTO } from 'app/mapa/models/model';
import { PuntoSemanal, ReporteClientesMes } from '../models/reporte-clientes.models';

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

  function crear(respuesta: ReporteClientesMes, vendedores: VendedorDTO[] = [{ codigo: '03', tipo: 'V', nombre: 'Juan Pérez' }]) {
    servicio = jasmine.createSpyObj('ReporteClientesService', ['mes', 'semanal']);
    servicio.mes.and.returnValue(of(respuesta));
    servicio.semanal.and.returnValue(of([]));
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

  it('conRespuestaVacia_muestraMensajeSinVentas', () => {
    crear(vacio);
    expect(texto()).toContain('Sin ventas para los filtros seleccionados');
  });

  it('elBuscadorFiltraClientesPorRazon', () => {
    crear(conDatos);
    fixture.componentInstance.buscar('bet');
    fixture.detectChanges();
    const grupos = fixture.componentInstance.grupos;
    expect(grupos.length).toBe(1);
    expect(grupos[0].clientes.map(c => c.razon)).toEqual(['Beto']);
  });

  it('alExpandirUnCliente_muestraFechaYMontoDeSusVentas', () => {
    crear(conDatos);
    const tabla = fixture.debugElement.query(By.directive(DatatableComponent)).componentInstance as DatatableComponent;
    fixture.componentInstance.alternarDetalle(tabla, conDatos.vendedores[0].clientes[0]);
    fixture.detectChanges();
    const detalle = fixture.nativeElement.querySelector('.detalle-ventas') as HTMLElement;
    expect(detalle.textContent).toContain('01-12-2026');
    expect(detalle.textContent).toContain('$ 60.000');
    const contenedor = fixture.nativeElement.querySelector('.datatable-row-detail') as HTMLElement;
    expect(contenedor.offsetHeight).toBeGreaterThan(0);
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

  it('conNombreOrazonNulos_noMuestraNullYElBuscadorNoFalla', () => {
    const conNulos: ReporteClientesMes = {
      ...conDatos,
      vendedores: [{
        ...conDatos.vendedores[0], nombreVendedor: null,
        clientes: [{ ...conDatos.vendedores[0].clientes[0], razon: null }]
      }]
    };
    crear(conNulos);
    const c = fixture.componentInstance;
    expect(() => c.buscar('x')).not.toThrow();
    c.buscar('');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.encabezado-vendedor .vendedor-nombre').textContent.trim()).toBe('03');
    expect(texto()).not.toContain('null');
  });

  it('alVolverALaPestana_losFiltrosDeTextoConservanSuValor', () => {
    crear(conDatos);
    const c = fixture.componentInstance;
    c.alEscribirCliente('ana');
    c.buscar('bet');
    c.activa = 2;
    fixture.detectChanges();
    c.activa = 1;
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('#filtroCliente') as HTMLInputElement).value).toBe('ana');
    expect((fixture.nativeElement.querySelector('#buscar') as HTMLInputElement).value).toBe('bet');
  });

  describe('evolucion semanal', () => {
    function lunesLocal(d: Date): Date {
      const l = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      l.setDate(l.getDate() - ((l.getDay() + 6) % 7));
      return l;
    }
    function iso(d: Date): string {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    it('porDefecto_pide12SemanasHastaElLunesActualSinVendedor', () => {
      jasmine.clock().install();
      try {
        // Jueves 10-dic-2026: el lunes de esa semana es el 7-dic.
        jasmine.clock().mockDate(new Date(2026, 11, 10, 15, 0));
        crear(vacio);
        const [desde, hasta, vendedor] = servicio.semanal.calls.mostRecent().args;
        expect(hasta).toBe('2026-12-07');
        expect(desde).toBe('2026-09-21'); // 11 semanas antes
        expect(vendedor).toBeUndefined();
      } finally {
        jasmine.clock().uninstall();
      }
    });

    it('opcionesDeRango_12_26_52', () => {
      crear(vacio);
      expect(fixture.componentInstance.opcionesSemanas).toEqual([12, 26, 52]);
      fixture.componentInstance.semanas = 26;
      fixture.componentInstance.alCambiarSemanal();
      const [desde, hasta] = servicio.semanal.calls.mostRecent().args;
      const lunes = lunesLocal(new Date());
      expect(hasta).toBe(iso(lunes));
      const inicio = new Date(lunes);
      inicio.setDate(inicio.getDate() - 25 * 7);
      expect(desde).toBe(iso(inicio));
    });

    it('alElegirVendedor_loEnviaYTodosNoEnviaNada', () => {
      crear(vacio);
      const c = fixture.componentInstance;
      c.vendedorSemanal = '03';
      c.alCambiarSemanal();
      expect(servicio.semanal.calls.mostRecent().args[2]).toBe('03');
      c.vendedorSemanal = '';
      c.alCambiarSemanal();
      expect(servicio.semanal.calls.mostRecent().args[2]).toBeUndefined();
    });

    it('conPuntos_armaElGraficoYAlVolverALaPestanaConservaVendedorYRango', async () => {
      crear(vacio);
      const puntos: PuntoSemanal[] = [{ semana: '2026-12-07', cartera: 10, atendidos: 4 }];
      servicio.semanal.and.returnValue(of(puntos));
      const c = fixture.componentInstance;
      c.vendedorSemanal = '03';
      c.semanas = 52;
      c.activa = 2;
      c.alCambiarSemanal();
      fixture.detectChanges();
      expect(c.configSemanal?.data.datasets.length).toBe(2);
      expect(fixture.nativeElement.querySelector('canvas')).not.toBeNull();
      c.activa = 1;
      fixture.detectChanges();
      c.activa = 2;
      fixture.detectChanges();
      await fixture.whenStable(); // ngModel aplica el valor al select de forma asíncrona
      expect((fixture.nativeElement.querySelector('#semanalVendedor') as HTMLSelectElement).selectedOptions[0].textContent)
        .toContain('Juan Pérez');
      expect(c.semanas).toBe(52);
      expect(fixture.nativeElement.querySelector('canvas')).not.toBeNull();
    });

    it('selectorDeVendedorTieneLaOpcionTodosLosVendedores', () => {
      crear(vacio);
      fixture.componentInstance.activa = 2;
      fixture.detectChanges();
      const sel = fixture.nativeElement.querySelector('#semanalVendedor') as HTMLSelectElement;
      expect(sel.options[0].textContent).toContain('Todos los vendedores');
    });
  });
});
