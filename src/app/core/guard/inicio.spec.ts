import { TestBed } from '@angular/core/testing';
import { AuthService } from '../service/auth.service';
import { rutaDeInicio } from './inicio';

describe('rutaDeInicio', () => {
  function con(isAdmin: boolean): string {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { isAdmin: () => isAdmin } }]
    });
    return TestBed.runInInjectionContext(() => rutaDeInicio());
  }

  it('admin_vaAlDashboard', () => {
    expect(con(true)).toBe('/dashboard');
  });

  it('noAdmin_vaAVentas', () => {
    expect(con(false)).toBe('/ventas');
  });
});
