import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService, mensaje } from '../core/api';
import { SesionService } from '../core/sesion';
import { TiempoRealService } from '../core/tiempo-real';
import { RestauranteInfo } from '../core/tipos';

/** El administrador entra desde cualquier lugar con correo y clave. */
@Component({
  selector: 'app-login-admin',
  imports: [FormsModule, RouterLink],
  template: `
  <div class="centro-pantalla">
    <form class="caja-form" (ngSubmit)="entrar()">
      <h1>Entrar como administrador</h1>
      <p>Ventas, carta y empleados de su restaurante.</p>
      <div class="campo"><label for="correo">Correo</label>
        <input id="correo" name="correo" type="email" autocomplete="username" [(ngModel)]="correo"></div>
      <div class="campo"><label for="clave">Clave</label>
        <input id="clave" name="clave" type="password" autocomplete="current-password" [(ngModel)]="clave"></div>
      @if (error()) { <p class="error-campo">{{ error() }}</p> }
      <button class="enviar" [disabled]="ocupado() || !correo || !clave">{{ ocupado() ? 'Entrando…' : 'Entrar' }}</button>
      <a class="enlace" routerLink="/entrar">Volver a la entrada del equipo</a>
    </form>
  </div>`,
})
export class LoginAdminPage {
  private api = inject(ApiService);
  private sesion = inject(SesionService);
  private tr = inject(TiempoRealService);
  private router = inject(Router);
  correo = '';
  clave = '';
  readonly error = signal('');
  readonly ocupado = signal(false);

  async entrar() {
    this.error.set('');
    this.ocupado.set(true);
    try {
      const r = await this.api.post<{ token: string; debeCambiarClave: boolean; restaurante: RestauranteInfo }>(
        '/api/auth/admin', { correo: this.correo.trim(), clave: this.clave });
      this.sesion.iniciar(r.token);
      this.sesion.fijarRestaurante(r.restaurante);
      if (!r.debeCambiarClave) this.tr.conectar();
      this.router.navigate([r.debeCambiarClave ? '/cambiar-clave' : '/']);
    } catch (e) { this.error.set(mensaje(e)); }
    finally { this.ocupado.set(false); }
  }
}
