import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgbActiveModal, NgbTypeaheadSelectItemEvent } from '@ng-bootstrap/ng-bootstrap';
import { environment } from 'environments/environment';
import Swal from 'sweetalert2';

import { ModificarUsuarioComponent } from './modificar-usuario.component';
import { VendedorDTO } from 'app/mapa/models/model';
import { Usuario } from '../models/model';

describe('ModificarUsuarioComponent', () => {
  let component: ModificarUsuarioComponent;
  let fixture: ComponentFixture<ModificarUsuarioComponent>;
  let httpMock: HttpTestingController;

  const vendedor: VendedorDTO = { codigo: '001', tipo: '0', nombre: 'Juan Perez' } as VendedorDTO;
  const usuario: Usuario = {
    id: 1, username: 'jperez', email: 'j@dipalza.cl', codigoVendedor: '001', tipoVendedor: '0',
    nombreVendedor: 'Juan Perez', enabled: true, locked: false, createdAt: null, nombre: null, colorVendedor: '#112233'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ModificarUsuarioComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), NgbActiveModal]
    }).compileComponents();

    fixture = TestBed.createComponent(ModificarUsuarioComponent);
    component = fixture.componentInstance;
    component.usuario = usuario;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/vendedores`).flush([vendedor]);
    httpMock.expectOne(`${environment.apiUrl}/vendedores/colores`).flush([]);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create y precarga el formulario con los datos del usuario', () => {
    expect(component.form.get('email')?.value).toBe('j@dipalza.cl');
    expect(component.form.get('enabled')?.value).toBeTrue();
    expect(component.vendedorSeleccionado).toEqual(vendedor);
  });

  it('un usuario con vendedor parte como vendedor; elegir "No" quita el vendedor', () => {
    expect(component.esVendedorControl.value).toBeTrue();

    component.esVendedorControl.setValue(false);

    expect(component.vendedorSeleccionado).toBeNull();
    expect(component.form.get('nombre')?.hasError('required')).toBeTrue();
  });

  it('no vendedor: envía el nombre ingresado y sin vendedor', () => {
    component.esVendedorControl.setValue(false);
    component.form.patchValue({ nombre: 'Juan Pérez Soto' });

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/1`);
    expect(req.request.body.nombre).toBe('Juan Pérez Soto');
    expect(req.request.body.codigoVendedor).toBeUndefined();
    req.flush({ ...usuario, nombre: 'Juan Pérez Soto' });
  });

  it('guarda los cambios y cierra el modal con el usuario actualizado', () => {
    component.form.patchValue({ enabled: false, locked: true });
    const closeSpy = spyOn(component.activeModal, 'close');

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      nombre: 'Juan Perez',
      email: 'j@dipalza.cl',
      codigoVendedor: '001',
      tipoVendedor: '0',
      enabled: false,
      locked: true
    });
    const actualizado: Usuario = { ...usuario, enabled: false, locked: true };
    req.flush(actualizado);

    expect(closeSpy).toHaveBeenCalledWith(actualizado);
  });

  it('muestra un toast con el mensaje de error del backend si falla la actualización', () => {
    const swalSpy = spyOn(Swal, 'fire');

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/1`);
    req.flush({ message: 'Ya existe un usuario con ese correo' }, { status: 400, statusText: 'Bad Request' });

    expect(swalSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      toast: true,
      icon: 'error',
      title: 'Ya existe un usuario con ese correo'
    }));
  });

  it('modificar_sinTocarColor_noLoQuita', () => {
    expect(component.colorVendedor).toBe('#112233');

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/1`);
    expect('colorVendedor' in req.request.body).toBeFalse();
    req.flush(usuario);
  });

  it('modificar_automatico_enviaVacio', () => {
    component.colorVendedor = null;

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/1`);
    expect(req.request.body.colorVendedor).toBe('');
    req.flush(usuario);
  });

  it('modificar_otroColor_loEnvia', () => {
    component.colorVendedor = '#445566';

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/1`);
    expect(req.request.body.colorVendedor).toBe('#445566');
    req.flush(usuario);
  });

  it('modificar_noVendedor_noEnviaColor', () => {
    component.colorVendedor = null;
    component.esVendedorControl.setValue(false);
    component.form.patchValue({ nombre: 'Luis' });

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/1`);
    expect('colorVendedor' in req.request.body).toBeFalse();
    req.flush(usuario);
  });

  it('modificar_colorOcupado_noEnvia', () => {
    component.ocupados = [{ codigo: '002', tipo: '0', nombre: 'Ana Soto', color: '#445566' }];
    component.colorVendedor = '#445566';

    component.submit();

    httpMock.expectNone(`${environment.apiUrl}/usuarios/1`);
  });

  it('modificar_error409_muestraMensaje', () => {
    const swalSpy = spyOn(Swal, 'fire');
    component.colorVendedor = '#445566';

    component.submit();

    httpMock.expectOne(`${environment.apiUrl}/usuarios/1`)
      .flush({ message: 'Ese color ya lo usa el vendedor Ana Soto.' }, { status: 409, statusText: 'Conflict' });

    expect(swalSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      toast: true,
      icon: 'error',
      title: 'Ese color ya lo usa el vendedor Ana Soto.'
    }));
  });

  it('modificar_cambioDeVendedor_usaElColorDelNuevoYNoLoEnvia', () => {
    const ana = { codigo: '002', tipo: '0', nombre: 'Ana Soto', color: '#0000ff' } as VendedorDTO;
    // El vendedor actual (001, #112233) figura como ocupado; al pasar a Ana ya no debe estorbar.
    component.ocupados = [{ codigo: '001', tipo: '0', nombre: 'Juan Perez', color: '#112233' }];

    component.seleccionarVendedor({ item: ana } as NgbTypeaheadSelectItemEvent<VendedorDTO>);

    expect(component.colorVendedor).toBe('#0000ff');
    expect(component.conflictoColor).toBeNull();

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/1`);
    expect(req.request.body.codigoVendedor).toBe('002');
    expect('colorVendedor' in req.request.body).toBeFalse();
    req.flush(usuario);
  });

  it('modificar_mismoColorEnOtraMayuscula_noLoEnvia', () => {
    component.colorVendedor = '#112233'.toUpperCase();

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/1`);
    expect('colorVendedor' in req.request.body).toBeFalse();
    req.flush(usuario);
  });
});
