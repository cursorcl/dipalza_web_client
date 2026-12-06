import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { of } from 'rxjs';
import { environment } from 'environments/environment';
import Swal from 'sweetalert2';

import { colorAutomaticoHex } from 'app/mapa/vendor-color';
import { ListadoUsuariosComponent } from './listado-usuarios.component';
import { Usuario } from '../models/model';

describe('ListadoUsuariosComponent', () => {
  let component: ListadoUsuariosComponent;
  let fixture: ComponentFixture<ListadoUsuariosComponent>;
  let httpMock: HttpTestingController;
  let modalSpy: jasmine.SpyObj<NgbModal>;

  const usuario: Usuario = {
    id: 1, username: 'jperez', email: 'j@dipalza.cl', codigoVendedor: null, tipoVendedor: null,
    nombreVendedor: null, enabled: true, locked: false, createdAt: null, colorVendedor: null, nombre: null
  };

  beforeEach(async () => {
    modalSpy = jasmine.createSpyObj('NgbModal', ['open']);
    modalSpy.open.and.returnValue({ componentInstance: {}, closed: of(undefined) } as any);

    await TestBed.configureTestingModule({
      imports: [ListadoUsuariosComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: NgbModal, useValue: modalSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ListadoUsuariosComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/usuarios`).flush([usuario]);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create y carga la lista', () => {
    expect(component.rows).toEqual([usuario]);
  });

  describe('color del vendedor', () => {
    const vendedor: Usuario = { ...usuario, id: 2, username: 'asoto', codigoVendedor: '001', tipoVendedor: '1', nombreVendedor: 'Ana Soto' };

    it('usa el color elegido', () => {
      expect(component.colorDe({ ...vendedor, colorVendedor: '#123456' })).toBe('#123456');
    });

    it('sin color elegido usa el automático del mapa', () => {
      expect(component.colorDe(vendedor)).toBe(colorAutomaticoHex('001', '1'));
    });

    it('un usuario que no es vendedor no tiene color', () => {
      expect(component.colorDe(usuario)).toBeNull();
    });

    it('la tabla muestra el color del vendedor', () => {
      component.rows = [{ ...vendedor, colorVendedor: '#123456' }];
      fixture.detectChanges();
      const punto: HTMLElement = fixture.nativeElement.querySelector('.color-vendedor');
      expect(punto).not.toBeNull();
      expect(punto.style.backgroundColor).toBe('rgb(18, 52, 86)');
    });
  });

  it('el buscador encuentra usuarios por su nombre', () => {
    component.temp = [usuario, { ...usuario, id: 2, username: 'lzamora', email: null, nombre: 'Luis Zamora' }];

    component.updateFilter({ target: { value: 'zamora' } } as unknown as Event);

    expect(component.rows.map(u => u.username)).toEqual(['lzamora']);
  });

  it('toggleHabilitado confirma y llama deshabilitar si el usuario está habilitado', () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);

    component.toggleHabilitado(usuario);

    return fixture.whenStable().then(() => {
      const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/1/deshabilitar`);
      expect(req.request.method).toBe('PATCH');
      req.flush({ ...usuario, enabled: false });

      httpMock.expectOne(`${environment.apiUrl}/usuarios`).flush([{ ...usuario, enabled: false }]);
    });
  });

  it('toggleBloqueado no llama al backend si el usuario cancela la confirmación', () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: false } as any);

    component.toggleBloqueado(usuario);

    return fixture.whenStable().then(() => {
      httpMock.expectNone(`${environment.apiUrl}/usuarios/1/bloquear`);
    });
  });

  describe('agregar', () => {
    it('muestra un aviso si el usuario se creó pero no se pudo enviar el correo', () => {
      const swalSpy = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
      modalSpy.open.and.returnValue({
        componentInstance: {},
        closed: of({ usuario, correoEnviado: false })
      } as any);

      component.agregar();

      expect(swalSpy).toHaveBeenCalledWith(jasmine.objectContaining({ icon: 'warning' }));
      httpMock.expectOne(`${environment.apiUrl}/usuarios`).flush([usuario]);
    });

    it('no muestra ningún aviso si el correo se envió correctamente', () => {
      const swalSpy = spyOn(Swal, 'fire');
      modalSpy.open.and.returnValue({
        componentInstance: {},
        closed: of({ usuario, correoEnviado: true })
      } as any);

      component.agregar();

      expect(swalSpy).not.toHaveBeenCalled();
      httpMock.expectOne(`${environment.apiUrl}/usuarios`).flush([usuario]);
    });

    it('no muestra ningún aviso si el modal se cerró sin resultado (cancelado)', () => {
      const swalSpy = spyOn(Swal, 'fire');
      modalSpy.open.and.returnValue({
        componentInstance: {},
        closed: of(undefined)
      } as any);

      component.agregar();

      expect(swalSpy).not.toHaveBeenCalled();
      httpMock.expectOne(`${environment.apiUrl}/usuarios`).flush([usuario]);
    });
  });
});
