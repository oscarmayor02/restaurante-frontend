import { Routes } from '@angular/router';
import { conPlataforma, conSesion, inicio, soloRoles } from './core/guardas';

export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [inicio], children: [] },
  { path: 'entrar', loadComponent: () => import('./paginas/entrada').then(m => m.EntradaPage) },
  { path: 'admin', loadComponent: () => import('./paginas/login-admin').then(m => m.LoginAdminPage) },
  { path: 'cambiar-clave', loadComponent: () => import('./paginas/cambiar-clave').then(m => m.CambiarClavePage) },
  {
    path: 'app', canActivate: [conSesion],
    loadComponent: () => import('./paginas/shell').then(m => m.ShellPage),
    children: [
      { path: 'salon', canActivate: [soloRoles('ADMIN', 'MESERO', 'CAJA')], loadComponent: () => import('./paginas/salon').then(m => m.SalonPage) },
      { path: 'cocina', canActivate: [soloRoles('ADMIN', 'COCINA')], loadComponent: () => import('./paginas/cocina').then(m => m.CocinaPage) },
      { path: 'domicilios', canActivate: [soloRoles('ADMIN', 'CAJA', 'DOMICILIARIO')], loadComponent: () => import('./paginas/domicilios').then(m => m.DomiciliosPage) },
      { path: 'caja', canActivate: [soloRoles('ADMIN', 'CAJA')], loadComponent: () => import('./paginas/caja').then(m => m.CajaPage) },
      { path: 'administracion', canActivate: [soloRoles('ADMIN')], loadComponent: () => import('./paginas/administracion').then(m => m.AdministracionPage) },
      { path: 'ajustes', canActivate: [soloRoles('ADMIN')], loadComponent: () => import('./paginas/ajustes').then(m => m.AjustesPage) },
      { path: '', pathMatch: 'full', canActivate: [inicio], children: [] },
    ],
  },
  { path: 'plataforma', loadComponent: () => import('./paginas/plataforma-login').then(m => m.PlataformaLoginPage) },
  { path: 'plataforma/panel', canActivate: [conPlataforma], loadComponent: () => import('./paginas/plataforma-panel').then(m => m.PlataformaPanelPage) },
  { path: '**', redirectTo: '' },
];
