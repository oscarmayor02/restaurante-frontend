import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, mensaje } from '../core/api';
import { SesionService } from '../core/sesion';
import { TiempoRealService } from '../core/tiempo-real';

@Component({
  selector: 'app-cambiar-clave',
  imports: [FormsModule],
  template: `
  <div class="centro-pantalla">
    <form class="caja-form" (ngSubmit)="guardar()">
      <h1>Ponga su propia clave</h1>
      <p>La clave que le entregaron es temporal. Elija una nueva y, si quiere, un PIN nuevo.</p>
      <div class="campo"><label for="actual">Clave temporal</label>
        <input id="actual" name="actual" type="password" autocomplete="current-password" [(ngModel)]="actual"></div>
      <div class="campo"><label for="nueva">Clave nueva</label>
        <input id="nueva" name="nueva" type="password" autocomplete="new-password" [(ngModel)]="nueva">
        <p class="pista">Mínimo 8 caracteres.</p></div>
      <div class="campo"><label for="repetir">Repita la clave nueva</label>
        <input id="repetir" name="repetir" type="password" autocomplete="new-password" [(ngModel)]="repetir"></div>
      <div class="campo"><label for="pin">PIN nuevo (opcional)</label>
        <input id="pin" name="pin" inputmode="numeric" maxlength="4" [(ngModel)]="pin" style="font-family:var(--mono);letter-spacing:.3em">
        <p class="pista">4 números. Sirve para entrar en los equipos y autorizar anulaciones.</p></div>
      @if (error()) { <p class="error-campo">{{ error() }}</p> }
      <button class="enviar" [disabled]="ocupado()">{{ ocupado() ? 'Guardando…' : 'Guardar y entrar' }}</button>
    </form>
  </div>`,
})
export class CambiarClavePage {
  private api = inject(ApiService);
  private sesion = inject(SesionService);
  private tr = inject(TiempoRealService);
  private router = inject(Router);
  actual = ''; nueva = ''; repetir = ''; pin = '';
  readonly error = signal('');
  readonly ocupado = signal(false);

  async guardar() {
    this.error.set('');
    if (this.nueva.length < 8) return this.error.set('La clave nueva debe tener mínimo 8 caracteres');
    if (this.nueva !== this.repetir) return this.error.set('Las dos claves nuevas no coinciden');
    if (this.pin && !/^[0-9]{4}$/.test(this.pin)) return this.error.set('El PIN son 4 números');
    this.ocupado.set(true);
    try {
      const r = await this.api.post<{ token: string }>('/api/auth/cambiar-clave',
        { actual: this.actual, nueva: this.nueva, nuevoPin: this.pin || null });
      this.sesion.iniciar(r.token);
      this.tr.conectar();
      this.router.navigate(['/']);
    } catch (e) { this.error.set(mensaje(e)); }
    finally { this.ocupado.set(false); }
  }
}
