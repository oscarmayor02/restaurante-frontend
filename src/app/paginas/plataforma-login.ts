import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, mensaje } from '../core/api';
import { SesionService } from '../core/sesion';

@Component({
  selector: 'app-plataforma-login',
  imports: [FormsModule],
  template: `
  <div class="centro-pantalla">
    <form class="caja-form" (ngSubmit)="entrar()">
      <h1>Panel de la plataforma</h1>
      <p>Restaurantes, mensualidades y soporte.</p>
      <div class="campo"><label for="p-correo">Correo</label>
        <input id="p-correo" name="correo" type="email" autocomplete="username" [(ngModel)]="correo"></div>
      <div class="campo"><label for="p-clave">Clave</label>
        <input id="p-clave" name="clave" type="password" autocomplete="current-password" [(ngModel)]="clave"></div>
      @if (error()) { <p class="error-campo">{{ error() }}</p> }
      <button class="enviar" [disabled]="ocupado()">{{ ocupado() ? 'Entrando…' : 'Entrar' }}</button>
    </form>
  </div>`,
})
export class PlataformaLoginPage {
  private api = inject(ApiService);
  private sesion = inject(SesionService);
  private router = inject(Router);
  correo = '';
  clave = '';
  readonly error = signal('');
  readonly ocupado = signal(false);

  constructor() { if (this.sesion.plataformaValida()) this.router.navigate(['/plataforma/panel']); }

  async entrar() {
    this.error.set('');
    this.ocupado.set(true);
    try {
      const r = await this.api.post<{ token: string }>('/api/plataforma/login', { correo: this.correo.trim(), clave: this.clave });
      this.sesion.fijarPlataforma(r.token);
      this.router.navigate(['/plataforma/panel']);
    } catch (e) { this.error.set(mensaje(e)); }
    finally { this.ocupado.set(false); }
  }
}
