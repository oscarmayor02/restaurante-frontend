import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SesionService } from './sesion';
import { Rol } from './tipos';

/** Primera pantalla de cada cargo. */
export const INICIO_POR_ROL: Record<Rol, string> = {
  ADMIN: '/app/salon', MESERO: '/app/salon', COCINA: '/app/cocina', CAJA: '/app/caja', DOMICILIARIO: '/app/domicilios',
};

export const conSesion: CanActivateFn = () => {
  const s = inject(SesionService), r = inject(Router);
  if (!s.usuario()) return r.parseUrl('/entrar');
  if (s.usuario()!.cambiarClave) return r.parseUrl('/cambiar-clave');
  return true;
};

export function soloRoles(...roles: Rol[]): CanActivateFn {
  return () => inject(SesionService).es(...roles) ? true : inject(Router).parseUrl('/');
}

export const conPlataforma: CanActivateFn = () =>
  inject(SesionService).plataformaValida() ? true : inject(Router).parseUrl('/plataforma');

export const inicio: CanActivateFn = () => {
  const u = inject(SesionService).usuario();
  return inject(Router).parseUrl(u ? (u.cambiarClave ? '/cambiar-clave' : INICIO_POR_ROL[u.rol]) : '/entrar');
};
