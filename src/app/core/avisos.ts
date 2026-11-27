import { Injectable, signal } from '@angular/core';

export interface Aviso { texto: string; error?: boolean; accion?: { texto: string; hacer: () => void }; }

/** Mensaje corto abajo de la pantalla ("Mesa 2 enviada a cocina"). */
@Injectable({ providedIn: 'root' })
export class AvisosService {
  readonly actual = signal<Aviso | null>(null);
  private reloj?: ReturnType<typeof setTimeout>;

  mostrar(texto: string, accion?: Aviso['accion']) { this.poner({ texto, accion }, accion ? 5000 : 2600); }
  error(texto: string) { this.poner({ texto, error: true }, 4000); }

  private poner(a: Aviso, ms: number) {
    clearTimeout(this.reloj);
    this.actual.set(a);
    this.reloj = setTimeout(() => this.actual.set(null), ms);
  }
}
