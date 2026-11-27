import { Injectable, inject, signal } from '@angular/core';
import { Client, StompSubscription } from '@stomp/stompjs';
import { environment } from '../../environments/environment';
import { SesionService } from './sesion';

type Oyente = (msg: any) => void;

/**
 * Conexión en vivo con el servidor. Cada pantalla escucha sus canales
 * (salon, cocina, caja, domicilios, carta, admin, mesero/{id}) y vuelve a pedir
 * su información cuando llega un aviso. Si la conexión se cae y regresa,
 * todas refrescan por si se perdieron algo.
 */
@Injectable({ providedIn: 'root' })
export class TiempoRealService {
  private sesion = inject(SesionService);
  private cliente?: Client;
  private oyentes = new Map<string, Set<Oyente>>();
  private suscripciones = new Map<string, StompSubscription>();
  private alReconectar = new Set<() => void>();
  readonly conectado = signal(false);

  conectar() {
    if (!this.sesion.usuario() || this.cliente?.active) return;
    this.cliente = new Client({
      brokerURL: environment.wsUrl,
      connectHeaders: { Authorization: 'Bearer ' + this.sesion.token() },
      reconnectDelay: 3000,
      heartbeatIncoming: 20000,
      heartbeatOutgoing: 20000,
      onConnect: () => {
        this.conectado.set(true);
        this.suscripciones.clear();
        for (const canal of this.oyentes.keys()) this.suscribir(canal);
        this.alReconectar.forEach(f => f());
      },
      onWebSocketClose: () => this.conectado.set(false),
      onStompError: () => this.conectado.set(false),
    });
    this.cliente.activate();
  }

  desconectar() {
    this.cliente?.deactivate();
    this.cliente = undefined;
    this.suscripciones.clear();
    this.conectado.set(false);
  }

  /** Escucha un canal. Devuelve la función para dejar de escuchar. */
  escuchar(canal: string, oyente: Oyente): () => void {
    if (!this.oyentes.has(canal)) this.oyentes.set(canal, new Set());
    this.oyentes.get(canal)!.add(oyente);
    if (this.conectado() && !this.suscripciones.has(canal)) this.suscribir(canal);
    return () => {
      const set = this.oyentes.get(canal);
      set?.delete(oyente);
      if (set && set.size === 0) {
        this.oyentes.delete(canal);
        this.suscripciones.get(canal)?.unsubscribe();
        this.suscripciones.delete(canal);
      }
    };
  }

  siReconecta(f: () => void): () => void {
    this.alReconectar.add(f);
    return () => this.alReconectar.delete(f);
  }

  private suscribir(canal: string) {
    const u = this.sesion.usuario();
    if (!u || !this.cliente?.connected) return;
    const sub = this.cliente.subscribe(`/topic/r/${u.rid}/${canal}`, m => {
      let cuerpo: any = {};
      try { cuerpo = JSON.parse(m.body); } catch { /* vacío */ }
      this.oyentes.get(canal)?.forEach(f => f(cuerpo));
    });
    this.suscripciones.set(canal, sub);
  }
}
