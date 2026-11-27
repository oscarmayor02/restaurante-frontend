import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { SesionService } from './sesion';

/** Pone el token que toca y, si la sesión dejó de valer (401), manda a la entrada. */
export const interceptorSesion: HttpInterceptorFn = (req, next) => {
  const sesion = inject(SesionService);
  const router = inject(Router);
  const esPlataforma = req.url.includes('/api/plataforma/');
  const esEquipo = req.url.includes('/api/equipos/');

  // Las pantallas de entrada nunca mandan token: uno viejo o vencido haría que el servidor rechace el login.
  const esEntrada =
    req.url.includes('/api/plataforma/login') || req.url.includes('/api/auth/admin') || esEquipo;

  const cabeceras: Record<string, string> = {};
  if (!esEntrada) {
    // Solo se manda un token que no haya vencido
    if (esPlataforma && sesion.plataformaValida())
      cabeceras['Authorization'] = 'Bearer ' + sesion.plataforma();
    else if (!esPlataforma && sesion.usuario())
      cabeceras['Authorization'] = 'Bearer ' + sesion.token();
  }
  if (esEquipo && sesion.equipo()) cabeceras['X-Equipo'] = sesion.equipo()!;

  return next(req.clone({ setHeaders: cabeceras })).pipe(
    catchError((e: HttpErrorResponse) => {
      if (e.status === 401 && !esEntrada) {
        if (esPlataforma) {
          sesion.fijarPlataforma(null);
          router.navigate(['/plataforma']);
        } else {
          sesion.salir();
          router.navigate(['/entrar']);
        }
      }
      return throwError(() => e);
    }),
  );
};
