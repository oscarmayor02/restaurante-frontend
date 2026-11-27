import { Injectable, computed, signal } from '@angular/core';
import { RestauranteInfo, Rol, Usuario } from './tipos';

const K_TOKEN = 'pedidos.token';
const K_EQUIPO = 'pedidos.equipo';
const K_REST = 'pedidos.restaurante';
const K_PLATAFORMA = 'pedidos.plataforma';

function leer(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } }
function escribir(k: string, v: string | null) {
  try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* modo privado */ }
}
function decodificar<T>(token: string | null): T | null {
  if (!token) return null;
  try {
    const base = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(atob(base).split('').map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''));
    return JSON.parse(json) as T;
  } catch { return null; }
}

/**
 * Quién usa este equipo:
 *  - token: sesión del empleado (dura el turno)
 *  - equipo: vínculo del equipo con el restaurante (dura hasta que el admin lo desvincule)
 *  - plataforma: sesión del dueño del software, separada de todo lo demás
 */
@Injectable({ providedIn: 'root' })
export class SesionService {
  readonly token = signal<string | null>(leer(K_TOKEN));
  readonly equipo = signal<string | null>(leer(K_EQUIPO));
  readonly plataforma = signal<string | null>(leer(K_PLATAFORMA));
  readonly restaurante = signal<RestauranteInfo | null>(JSON.parse(leer(K_REST) ?? 'null'));

  readonly usuario = computed(() => {
    const u = decodificar<Usuario>(this.token());
    return u && u.exp * 1000 > Date.now() ? u : null;
  });
  readonly plataformaValida = computed(() => {
    const p = decodificar<{ exp: number; nombre: string }>(this.plataforma());
    return p && p.exp * 1000 > Date.now() ? p : null;
  });

  constructor() { this.aplicarColor(this.restaurante()?.color); }

  iniciar(token: string) { this.token.set(token); escribir(K_TOKEN, token); }
  salir() { this.token.set(null); escribir(K_TOKEN, null); }
  fijarEquipo(t: string | null) { this.equipo.set(t); escribir(K_EQUIPO, t); }
  fijarPlataforma(t: string | null) { this.plataforma.set(t); escribir(K_PLATAFORMA, t); }
  fijarRestaurante(r: RestauranteInfo) {
    this.restaurante.set(r);
    escribir(K_REST, JSON.stringify(r));
    this.aplicarColor(r.color);
  }

  es(...roles: Rol[]): boolean { const u = this.usuario(); return !!u && roles.includes(u.rol); }

  /** Cada restaurante usa su propio color de marca. */
  private aplicarColor(color?: string) {
    if (color && /^#[0-9a-f]{6}$/i.test(color)) document.documentElement.style.setProperty('--brasa', color);
  }
}
