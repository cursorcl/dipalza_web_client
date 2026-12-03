import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';

import { escribirBusqueda, esperarTabla } from '../horarios/tabla-testing.spec';
import { RutasConduccionComponent } from './rutas-conduccion.component';
import { Conduccion, RutaConduccion, RutasConduccionService } from './rutas-conduccion.service';

describe('RutasConduccionComponent', () => {
  let fixture: ComponentFixture<RutasConduccionComponent>;
  let component: RutasConduccionComponent;
  let servicio: jasmine.SpyObj<RutasConduccionService>;

  const conducciones: Conduccion[] = [
    { codigo: 'C1', descripcion: 'FLETE NORMAL', valor: 3500 },
    { codigo: 'C2', descripcion: 'FLETE LARGO', valor: 6000 }
  ];

  function rutas(): RutaConduccion[] {
    return [
      { codigo: 'R01', descripcion: 'CENTRO', codigoConduccion: 'C1', nombreConduccion: 'FLETE NORMAL', valorConduccion: 3500 },
      { codigo: 'R12', descripcion: 'NUEVA', codigoConduccion: null, nombreConduccion: null, valorConduccion: null }
    ];
  }

  function select(valor: string): HTMLSelectElement {
    return { value: valor } as HTMLSelectElement;
  }

  beforeEach(async () => {
    servicio = jasmine.createSpyObj<RutasConduccionService>('RutasConduccionService', [
      'listarRutas', 'listarConducciones', 'contarVentasPendientes', 'asignarConduccion',
      'obtenerPorDefecto', 'definirPorDefecto'
    ]);
    servicio.listarRutas.and.returnValue(of(rutas()));
    servicio.listarConducciones.and.returnValue(of(conducciones));
    servicio.obtenerPorDefecto.and.returnValue(of('C1'));

    await TestBed.configureTestingModule({
      imports: [RutasConduccionComponent],
      providers: [provideRouter([]), { provide: RutasConduccionService, useValue: servicio }]
    }).compileComponents();

    fixture = TestBed.createComponent(RutasConduccionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('muestra una fila por ruta con el valor en CLP y resalta la ruta sin conducción', async () => {
    await esperarTabla(fixture);
    const filas: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('datatable-body-row'));
    expect(filas.length).toBe(2);
    expect(filas[0].textContent).toContain('$3.500');
    expect(filas[0].classList).not.toContain('sin-conduccion');
    expect(filas[1].classList).toContain('sin-conduccion');
    expect(component.porDefecto).toBe('C1');
  });

  it('los selectores muestran solo el código de cada conducción', async () => {
    await esperarTabla(fixture);
    const opciones = (sel: string) => Array.from(fixture.nativeElement.querySelectorAll(`${sel} option`) as NodeListOf<HTMLOptionElement>)
      .map(o => o.textContent!.trim());
    const esperadas = ['— sin conducción —', 'C1', 'C2'];

    expect(opciones('#conduccion-por-defecto')).toEqual(esperadas);
    expect(opciones('select[aria-label="Conducción de la ruta R01"]')).toEqual(esperadas);
  });

  it('filtro_buscar_reduceFilas', () => {
    expect(component.rows.length).toBe(2);
    escribirBusqueda(fixture, '#buscarRutas', 'r12');
    expect(component.rows.length).toBe(1);
    expect(component.rows[0].codigo).toBe('R12');
    escribirBusqueda(fixture, '#buscarRutas', 'cent');
    expect(component.rows.length).toBe(1);
    expect(component.rows[0].codigo).toBe('R01');
    escribirBusqueda(fixture, '#buscarRutas', '');
    expect(component.rows.length).toBe(2);
    expect(component.rutas.length).toBe(2);
  });

  it('filtro_reiniciaPagina', () => {
    component.table!.offset = 3;
    escribirBusqueda(fixture, '#buscarRutas', 'r12');
    expect(component.table!.offset).toBe(0);
  });

  it('sin ventas pendientes asigna sin pedir confirmación', async () => {
    const fire = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    servicio.contarVentasPendientes.and.returnValue(of(0));
    servicio.asignarConduccion.and.returnValue(of({ ...rutas()[0], codigoConduccion: 'C2', valorConduccion: 6000 }));

    await component.cambiarConduccion(component.rutas[0], select('C2'));

    expect(servicio.asignarConduccion).toHaveBeenCalledWith('R01', 'C2');
    expect(fire).not.toHaveBeenCalledWith(jasmine.objectContaining({ showCancelButton: true }));
    expect(component.rutas[0].valorConduccion).toBe(6000);
  });

  it('con ventas pendientes pide confirmación y al confirmar asigna', async () => {
    const fire = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    servicio.contarVentasPendientes.and.returnValue(of(2));
    servicio.asignarConduccion.and.returnValue(of({ ...rutas()[0], codigoConduccion: 'C2' }));

    await component.cambiarConduccion(component.rutas[0], select('C2'));

    const opciones = fire.calls.first().args[0] as any;
    expect(opciones.showCancelButton).toBeTrue();
    expect(opciones.text).toContain('2 ventas sin facturar');
    expect(servicio.asignarConduccion).toHaveBeenCalledWith('R01', 'C2');
  });

  it('al cancelar la confirmación no asigna y el selector vuelve al valor anterior', async () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: false } as any);
    servicio.contarVentasPendientes.and.returnValue(of(2));
    const sel = select('C2');

    await component.cambiarConduccion(component.rutas[0], sel);

    expect(servicio.asignarConduccion).not.toHaveBeenCalled();
    expect(sel.value).toBe('C1');
    expect(component.rutas[0].codigoConduccion).toBe('C1');
  });

  it('elegir "sin conducción" asigna null', async () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    servicio.contarVentasPendientes.and.returnValue(of(0));
    servicio.asignarConduccion.and.returnValue(of({ ...rutas()[0], codigoConduccion: null }));

    await component.cambiarConduccion(component.rutas[0], select(''));

    expect(servicio.asignarConduccion).toHaveBeenCalledWith('R01', null);
  });

  it('si falla el guardado revierte el selector y muestra un error', async () => {
    const fire = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    servicio.contarVentasPendientes.and.returnValue(of(0));
    servicio.asignarConduccion.and.returnValue(throwError(() => new Error('400')));
    const sel = select('C2');

    await component.cambiarConduccion(component.rutas[0], sel);

    expect(sel.value).toBe('C1');
    expect(fire).toHaveBeenCalledWith(jasmine.objectContaining({ toast: true, icon: 'error' }));
  });

  it('cambiar la conducción por defecto la guarda sin confirmación', async () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    servicio.definirPorDefecto.and.returnValue(of(void 0));

    await component.cambiarPorDefecto(select('C2'));

    expect(servicio.definirPorDefecto).toHaveBeenCalledWith('C2');
    expect(component.porDefecto).toBe('C2');
  });

  it('si falla guardar la conducción por defecto revierte el selector', async () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    servicio.definirPorDefecto.and.returnValue(throwError(() => new Error('400')));
    const sel = select('C2');

    await component.cambiarPorDefecto(sel);

    expect(sel.value).toBe('C1');
    expect(component.porDefecto).toBe('C1');
  });
});
