import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgbActiveModal, NgbTypeaheadSelectItemEvent } from '@ng-bootstrap/ng-bootstrap';
import { environment } from 'environments/environment';
import Swal from 'sweetalert2';

import { CrearUsuarioComponent } from './crear-usuario.component';
import { VendedorDTO } from 'app/mapa/models/model';
import { CrearUsuarioResult } from '../models/model';

describe('CrearUsuarioComponent', () => {
  let component: CrearUsuarioComponent;
  let fixture: ComponentFixture<CrearUsuarioComponent>;
  let httpMock: HttpTestingController;

  const vendedor: VendedorDTO = { codigo: '001', tipo: '0', nombre: 'Juan Perez' } as VendedorDTO;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CrearUsuarioComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), NgbActiveModal]
    }).compileComponents();

    fixture = TestBed.createComponent(CrearUsuarioComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([vendedor]);
    httpMock.expectOne(`${environment.apiUrl}/vendedores/colores`).flush([]);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('generarClave rellena el campo password con al menos 8 caracteres', () => {
    component.generarClave();
    expect(component.form.get('password')?.value.length).toBeGreaterThanOrEqual(8);
  });

  it('no vendedor: oculta el vendedor, exige el nombre y lo envía sin espacios sobrantes', () => {
    component.esVendedorControl.setValue(false);
    component.form.patchValue({ username: 'lzamora', password: 'claveLarga1' });

    component.submit();
    httpMock.expectNone(`${environment.apiUrl}/usuarios`);
    expect(component.form.get('nombre')?.hasError('required')).toBeTrue();

    component.form.patchValue({ nombre: '  Luis Zamora ' });

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios`);
    expect(req.request.body.nombre).toBe('Luis Zamora');
    expect(req.request.body.codigoVendedor).toBeUndefined();
    req.flush({ usuario: { id: 2, username: 'lzamora', email: null, codigoVendedor: null, tipoVendedor: null, nombreVendedor: null, enabled: true, locked: false, createdAt: null, nombre: 'Luis Zamora', colorVendedor: null }, correoEnviado: false });
  });

  it('vendedor: no deja guardar sin elegir un vendedor de la lista', () => {
    component.form.patchValue({ username: 'jperez', password: 'claveLarga1' });

    component.submit();

    httpMock.expectNone(`${environment.apiUrl}/usuarios`);
    expect(component.faltaVendedor).toBeTrue();
  });

  it('crea el usuario y cierra el modal con el resultado', () => {
    component.form.patchValue({ username: 'nuevo', email: 'nuevo@dipalza.cl', password: 'claveLarga1' });
    component.vendedorSeleccionado = vendedor;
    const closeSpy = spyOn(component.activeModal, 'close');

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      username: 'nuevo',
      email: 'nuevo@dipalza.cl',
      codigoVendedor: '001',
      tipoVendedor: '0',
      password: 'claveLarga1',
      nombre: 'Juan Perez'
    });
    const result: CrearUsuarioResult = {
      usuario: { id: 1, username: 'nuevo', email: 'nuevo@dipalza.cl', codigoVendedor: '001', tipoVendedor: '0', nombreVendedor: 'Juan Perez', enabled: true, locked: false, createdAt: null, nombre: null, colorVendedor: null },
      correoEnviado: true
    };
    req.flush(result);

    expect(closeSpy).toHaveBeenCalledWith(result);
  });

  it('muestra un toast con el mensaje de error del backend si falla la creación', () => {
    const swalSpy = spyOn(Swal, 'fire');
    component.esVendedorControl.setValue(false);
    component.form.patchValue({ username: 'jperez', nombre: 'Juan Pérez', password: 'claveLarga1' });

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios`);
    req.flush({ message: 'Ya existe un usuario con ese username' }, { status: 400, statusText: 'Bad Request' });

    expect(swalSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      toast: true,
      icon: 'error',
      title: 'Ya existe un usuario con ese username'
    }));
  });

  it('no permite guardar si el formulario es inválido', () => {
    component.submit();
    httpMock.expectNone(`${environment.apiUrl}/usuarios`);
  });

  it('crear_vendedorConColor_enviaColor', () => {
    component.form.patchValue({ username: 'nuevo', password: 'claveLarga1' });
    component.vendedorSeleccionado = vendedor;
    component.colorVendedor = '#aa00bb';

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios`);
    expect(req.request.body.colorVendedor).toBe('#aa00bb');
    req.flush({ usuario: {}, correoEnviado: false });
  });

  it('crear_vendedorConColor_automatico_enviaVacio', () => {
    component.form.patchValue({ username: 'nuevo', password: 'claveLarga1' });
    component.seleccionarVendedor({ item: { ...vendedor, color: '#ff0000' } } as any);
    expect(component.colorVendedor).toBe('#ff0000');
    component.colorVendedor = null;

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios`);
    expect(req.request.body.colorVendedor).toBe('');
    req.flush({ usuario: {}, correoEnviado: false });
  });

  it('crear_vendedorConColor_sinCambiarlo_noEnviaColor', () => {
    component.form.patchValue({ username: 'nuevo', password: 'claveLarga1' });
    component.seleccionarVendedor({ item: { ...vendedor, color: '#ff0000' } } as any);

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios`);
    expect(req.request.body.colorVendedor).toBeUndefined();
    req.flush({ usuario: {}, correoEnviado: false });
  });

  it('crear_vendedorAutomatico_noEnviaColor', () => {
    component.form.patchValue({ username: 'nuevo', password: 'claveLarga1' });
    component.vendedorSeleccionado = vendedor;

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios`);
    expect(req.request.body.colorVendedor).toBeUndefined();
    req.flush({ usuario: {}, correoEnviado: false });
  });

  it('noVendedor_noEnviaColor', () => {
    component.colorVendedor = '#aa00bb';
    component.esVendedorControl.setValue(false);
    component.form.patchValue({ username: 'lzamora', nombre: 'Luis', password: 'claveLarga1' });

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios`);
    expect(req.request.body.colorVendedor).toBeUndefined();
    req.flush({ usuario: {}, correoEnviado: false });
  });

  it('colorOcupado_porOtroVendedor_noEnvia', () => {
    component.ocupados = [{ codigo: '002', tipo: '0', nombre: 'Ana Soto', color: '#aa00bb' }];
    component.form.patchValue({ username: 'nuevo', password: 'claveLarga1' });
    component.vendedorSeleccionado = vendedor;
    component.colorVendedor = '#AA00BB';

    const guardar = spyOn(component['usuariosService'], 'crear');

    component.submit();

    expect(component.conflictoColor).not.toBeNull();
    expect(guardar).not.toHaveBeenCalled();
    httpMock.expectNone(`${environment.apiUrl}/usuarios`);
  });

  it('error 409: muestra el mensaje del servidor tal cual', () => {
    const swalSpy = spyOn(Swal, 'fire');
    component.form.patchValue({ username: 'nuevo', password: 'claveLarga1' });
    component.vendedorSeleccionado = vendedor;
    component.colorVendedor = '#aa00bb';

    component.submit();

    httpMock.expectOne(`${environment.apiUrl}/usuarios`)
      .flush({ message: 'Ese color ya lo usa el vendedor Ana Soto.' }, { status: 409, statusText: 'Conflict' });

    expect(swalSpy).toHaveBeenCalledWith(jasmine.objectContaining({ title: 'Ese color ya lo usa el vendedor Ana Soto.' }));
  });

  it('al elegir vendedor precarga su color', () => {
    const ana = { codigo: '002', tipo: '0', nombre: 'Ana Soto', color: '#0000ff' } as VendedorDTO;

    component.seleccionarVendedor({ item: ana } as NgbTypeaheadSelectItemEvent<VendedorDTO>);
    expect(component.colorVendedor).toBe('#0000ff');

    component.seleccionarVendedor({ item: { ...ana, color: null } } as unknown as NgbTypeaheadSelectItemEvent<VendedorDTO>);
    expect(component.colorVendedor).toBeNull();
  });
});
