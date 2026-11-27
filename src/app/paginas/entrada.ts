import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService, ErrorApi, mensaje } from '../core/api';
import { SesionService } from '../core/sesion';
import { TiempoRealService } from '../core/tiempo-real';
import { NOMBRE_ROL, RestauranteInfo, Rol } from '../core/tipos';
import { TecladoPin } from '../compartido/teclado-pin';

interface Persona {
  id: string;
  nombre: string;
  rol: Rol;
}

/**
 * Primera pantalla de cada equipo:
 *  1. Si no está vinculado, pide el código de 6 dígitos que genera el admin.
 *  2. Si ya lo está: "¿Quién va a usar este equipo?". Tocar el nombre basta.
 *  3. El administrador, además, pone su PIN.
 */
@Component({
  selector: 'app-entrada',
  imports: [FormsModule, RouterLink, TecladoPin],
  template: ` <div class="centro-pantalla">
    <div class="entrada-caja">
      <div class="logo">{{ restaurante()?.nombre ?? 'Pedidos' }}</div>
      <p class="logo-sub">Sistema de pedidos</p>

      @switch (paso()) {
        @case ('cargando') {
          <p class="logo-sub">Cargando…</p>
        }
        @case ('vincular') {
          <h2>Vincular este equipo</h2>
          <p class="logo-sub" style="margin-bottom:18px">
            Pida al administrador un código en Ajustes → Equipos.
          </p>
          <form (ngSubmit)="vincular()" style="text-align:left">
            <div class="campo">
              <label for="codigo">Código de 6 números</label>
              <input
                id="codigo"
                name="codigo"
                [(ngModel)]="codigo"
                inputmode="numeric"
                maxlength="6"
                autocomplete="one-time-code"
                style="font-family:var(--mono);font-size:22px;letter-spacing:.2em;text-align:center"
              />
            </div>
            <div class="campo">
              <label for="nombre-equipo">¿Qué equipo es?</label>
              <input
                id="nombre-equipo"
                name="nombre"
                [(ngModel)]="nombreEquipo"
                placeholder="Tableta cocina, celular de Juan…"
              />
            </div>
            @if (error()) {
              <p class="error-campo">{{ error() }}</p>
            }
            <button
              class="enviar"
              [disabled]="ocupado() || codigo.length !== 6 || !nombreEquipo.trim()"
            >
              {{ ocupado() ? 'Vinculando…' : 'Vincular equipo' }}
            </button>
          </form>
        }
        @case ('nombres') {
          <h2>¿Quién va a usar este equipo?</h2>
          <div class="nombres">
            @for (p of personas(); track p.id) {
              <button [class.admin]="p.rol === 'ADMIN'" (click)="elegir(p)" [disabled]="ocupado()">
                <b>{{ p.nombre }}</b
                ><span>{{ nombreRol[p.rol] }}</span>
              </button>
            }
          </div>
          @if (error()) {
            <p class="error-campo" style="margin-top:12px">{{ error() }}</p>
          }
        }
        @case ('pin') {
          <h2>PIN de {{ elegido()?.nombre }}</h2>
          <app-teclado-pin [error]="error()" (completo)="entrar(elegido()!, $event)" />
          <button class="enlace" (click)="volver()">Elegir otra persona</button>
        }
      }
      @if (paso() !== 'pin') {
        <br /><a class="enlace" routerLink="/admin">Soy administrador: entrar con correo</a>
      }
    </div>
  </div>`,
})
export class EntradaPage implements OnInit {
  private api = inject(ApiService);
  private sesion = inject(SesionService);
  private tr = inject(TiempoRealService);
  private router = inject(Router);

  readonly nombreRol = NOMBRE_ROL;
  readonly paso = signal<'cargando' | 'vincular' | 'nombres' | 'pin'>('cargando');
  // Un equipo sin vincular todavía no es de ningún restaurante: el código decide cuál
  readonly restaurante = signal<RestauranteInfo | null>(
    this.sesion.equipo() ? this.sesion.restaurante() : null,
  );
  readonly personas = signal<Persona[]>([]);
  readonly elegido = signal<Persona | null>(null);
  readonly error = signal('');
  readonly ocupado = signal(false);
  codigo = '';
  nombreEquipo = '';

  ngOnInit() {
    if (this.sesion.usuario()) {
      this.router.navigate(['/']);
      return;
    }
    this.sesion.equipo() ? this.cargarPersonas() : this.paso.set('vincular');
  }

  async vincular() {
    this.error.set('');
    this.ocupado.set(true);
    try {
      const r = await this.api.post<{ equipoToken: string; restaurante: RestauranteInfo }>(
        '/api/equipos/vincular',
        { codigo: this.codigo, nombre: this.nombreEquipo.trim() },
      );
      this.sesion.fijarEquipo(r.equipoToken);
      this.sesion.fijarRestaurante(r.restaurante);
      this.restaurante.set(r.restaurante);
      await this.cargarPersonas();
    } catch (e) {
      this.error.set(mensaje(e));
    } finally {
      this.ocupado.set(false);
    }
  }

  async cargarPersonas() {
    try {
      const r = await this.api.get<{ restaurante: RestauranteInfo; empleados: Persona[] }>(
        '/api/equipos/quienes',
      );
      this.sesion.fijarRestaurante(r.restaurante);
      this.restaurante.set(r.restaurante);
      this.personas.set(r.empleados);
      this.paso.set('nombres');
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 401) {
        this.sesion.fijarEquipo(null);
        this.paso.set('vincular');
      } else this.paso.set('nombres');
      this.error.set(mensaje(e));
    }
  }

  elegir(p: Persona) {
    this.error.set('');
    if (p.rol === 'ADMIN') {
      this.elegido.set(p);
      this.paso.set('pin');
    } else this.entrar(p);
  }

  volver() {
    this.error.set('');
    this.elegido.set(null);
    this.paso.set('nombres');
  }

  async entrar(p: Persona, pin?: string) {
    this.error.set('');
    this.ocupado.set(true);
    try {
      const r = await this.api.post<{ token: string }>('/api/equipos/entrar', {
        empleadoId: p.id,
        pin,
      });
      this.sesion.iniciar(r.token);
      this.tr.conectar();
      this.router.navigate(['/']);
    } catch (e) {
      this.error.set(mensaje(e));
    } finally {
      this.ocupado.set(false);
    }
  }
}
