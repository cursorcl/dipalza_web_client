import { inject } from '@angular/core';
import { AuthService } from '../service/auth.service';

/**
 * Página de inicio según el perfil: los administradores llegan al dashboard y el resto a Ventas por Facturar.
 * Debe depender del perfil porque AdminGuard devuelve a '/' a quien no es admin: un inicio fijo en una página
 * solo-admin dejaría a esos usuarios rebotando.
 */
export function rutaDeInicio(): string {
  return inject(AuthService).isAdmin() ? '/dashboard' : '/ventas';
}
