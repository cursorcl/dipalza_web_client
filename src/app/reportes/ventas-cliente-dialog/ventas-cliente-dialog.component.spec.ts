import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { VentasClienteDialogComponent } from './ventas-cliente-dialog.component';
import { ClienteMes } from '../models/reporte-clientes.models';
import { formatearPesos } from 'app/metas/formato-metas';

const cliente: ClienteMes = {
  codigo: 'A', rut: '1-1', razon: 'Almacén Ana', cantidadVentas: 2, total: 100000,
  ventas: [{ id: 1, fecha: '2026-12-01', monto: 60000 }, { id: 2, fecha: '2026-12-02', monto: 40000 }]
};

describe('VentasClienteDialogComponent', () => {
  let fixture: ComponentFixture<VentasClienteDialogComponent>;
  let modal: jasmine.SpyObj<NgbActiveModal>;

  beforeEach(() => {
    modal = jasmine.createSpyObj('NgbActiveModal', ['close']);
    TestBed.configureTestingModule({ providers: [{ provide: NgbActiveModal, useValue: modal }] });
    fixture = TestBed.createComponent(VentasClienteDialogComponent);
    const c = fixture.componentInstance;
    c.cliente = cliente;
    c.vendedor = '03 · Juan Pérez';
    c.mes = '2026-12';
    fixture.detectChanges();
  });

  it('muestraClienteVendedorMesYCadaVentaConElTotal', () => {
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Ventas de Almacén Ana');
    expect(texto).toContain('1-1');
    expect(texto).toContain('03 · Juan Pérez');
    expect(texto).toContain('12-2026');
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(2);
    expect(texto).toContain('01-12-2026');
    expect(texto).toContain(formatearPesos(60000));
    expect(texto).toContain('2 ventas');
    expect(texto).toContain(formatearPesos(100000));
  });

  it('cerrar_cierraElDialogo', () => {
    (fixture.nativeElement.querySelector('.modal-footer button') as HTMLButtonElement).click();
    expect(modal.close).toHaveBeenCalled();
  });
});
