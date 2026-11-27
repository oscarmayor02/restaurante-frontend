import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api';
import { Carta, Nota, Producto } from './tipos';

/** La carta se pide una vez y se actualiza sola cuando el admin la cambia. */
@Injectable({ providedIn: 'root' })
export class CartaService {
  private api = inject(ApiService);
  readonly carta = signal<Carta | null>(null);
  private porId = new Map<string, Producto>();

  async cargar() {
    const c = await this.api.get<Carta>('/api/carta');
    this.porId.clear();
    c.categorias.forEach(cat => cat.productos.forEach(p => this.porId.set(p.id, p)));
    this.carta.set(c);
  }

  producto(id: string) { return this.porId.get(id); }

  /** Notas rápidas de la categoría; si no tiene, las generales. */
  notasPara(categoriaId: string): Nota[] {
    const c = this.carta();
    if (!c) return [];
    const propias = c.categorias.find(x => x.id === categoriaId)?.notas ?? [];
    return propias.length ? propias : c.notasGenerales;
  }
}
