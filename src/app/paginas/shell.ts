import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AvisosMesaService } from '../core/avisos-mesa';
import { CartaService } from '../core/carta';
import { SesionService } from '../core/sesion';
import { TiempoRealService } from '../core/tiempo-real';
import { NOMBRE_ROL, Rol } from '../core/tipos';
import { AlertasImpresion } from '../compartido/alertas-impresion';

const PESTANAS: { ruta: string; texto: string; roles: Rol[] }[] = [
  { ruta: 'salon', texto: 'Salón', roles: ['ADMIN', 'MESERO', 'CAJA'] },
  { ruta: 'cocina', texto: 'Cocina', roles: ['ADMIN', 'COCINA'] },
  { ruta: 'domicilios', texto: 'Domicilios', roles: ['ADMIN', 'CAJA', 'DOMICILIARIO'] },
  { ruta: 'caja', texto: 'Caja', roles: ['ADMIN', 'CAJA'] },
  { ruta: 'administracion', texto: 'Administración', roles: ['ADMIN'] },
  { ruta: 'ajustes', texto: 'Ajustes', roles: ['ADMIN'] },
];

/** Barra de arriba y pestañas. Cada cargo ve solo las suyas. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AlertasImpresion],
  template: `
  <div class="shell">
    <header class="barra">
      <div class="marca"><b>{{ sesion.restaurante()?.nombre ?? 'Pedidos' }}</b><span>Sistema de pedidos</span></div>
      @if (pestanas().length > 1) {
        <nav class="roles" aria-label="Secciones">
          @for (p of pestanas(); track p.ruta) {
            <a [routerLink]="p.ruta" routerLinkActive="activa">{{ p.texto }}@if (p.ruta === 'salon') {<span class="globo">{{ avisos.lista().length || '' }}</span>}</a>
          }
        </nav>
      }
      <span class="conexion" [class.caida]="!tr.conectado()" [attr.title]="tr.conectado() ? 'Conectado' : 'Sin conexión en vivo, reintentando'"></span>
      <span class="reloj">{{ reloj() }}</span>
      <div class="yo"><span><b>{{ sesion.usuario()?.nombre }}</b> {{ rol() }}</span>
        <button class="chico linea" (click)="salir()">Salir</button></div>
    </header>
    <app-alertas-impresion />
    <main class="escena"><router-outlet /></main>
  </div>`,
})
export class ShellPage implements OnInit, OnDestroy {
  readonly sesion = inject(SesionService);
  readonly tr = inject(TiempoRealService);
  readonly avisos = inject(AvisosMesaService);
  private carta = inject(CartaService);
  private router = inject(Router);

  readonly reloj = signal('');
  readonly pestanas = computed(() => {
    const u = this.sesion.usuario();
    return u ? PESTANAS.filter(p => p.roles.includes(u.rol)) : [];
  });
  readonly rol = computed(() => { const u = this.sesion.usuario(); return u ? NOMBRE_ROL[u.rol].toLowerCase() : ''; });
  private intervalo?: ReturnType<typeof setInterval>;
  private bajaCarta?: () => void;

  ngOnInit() {
    this.tr.conectar();
    this.carta.cargar().catch(() => { /* se reintenta al reconectar */ });
    this.bajaCarta = this.tr.escuchar('carta', () => this.carta.cargar());
    this.avisos.iniciar();
    const tic = () => this.reloj.set(new Date().toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }));
    tic();
    this.intervalo = setInterval(tic, 15000);
  }

  ngOnDestroy() { clearInterval(this.intervalo); this.bajaCarta?.(); }

  salir() {
    this.avisos.detener();
    this.tr.desconectar();
    this.sesion.salir();
    this.router.navigate([this.sesion.equipo() ? '/entrar' : '/admin']);
  }
}
