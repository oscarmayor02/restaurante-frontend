import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { ApiService, mensaje } from '../core/api';
import { AvisosService } from '../core/avisos';
import { escucharCanales } from '../core/escucha';
import { cronometro, minutosDesde } from '../core/formato';
import { Comanda } from '../core/tipos';

/** Pantalla de cocina: lo que entra, en orden de llegada, con cronómetro. */
@Component({
  selector: 'app-cocina',
  template: `
  <div class="lienzo">
    <h2 class="titulo-vista">En preparación</h2>
    <p class="sub-vista">{{ comandas().length }} {{ comandas().length === 1 ? 'comanda pendiente' : 'comandas pendientes' }}. Toque un plato para tacharlo.</p>
    <div class="comandas">
      @for (c of comandas(); track c.id) {
        <article class="comanda" [class.media]="min(c) >= 10 && min(c) < 20" [class.tarde]="min(c) >= 20">
          <div class="comanda-tapa">
            <span class="comanda-mesa">{{ c.tipo === 'MESA' ? 'Mesa ' + c.mesa : 'Domicilio' }}</span>
            <span class="etiqueta" [class.dom]="c.tipo === 'DOMICILIO'">{{ c.tipo === 'MESA' ? c.mesero : c.cliente }}</span>
            <span class="cronometro">{{ reloj(c) }}</span>
          </div>
          <div class="comanda-items">
            @for (i of c.items; track $index) {
              <button class="item" [class.hecho]="tachado(c.id, $index)" (click)="tachar(c.id, $index)">
                <span class="cant">{{ i.cantidad }}×</span>
                <span class="que">{{ i.nombre }}@if (i.nota) { <span class="nota">{{ i.nota }}</span> }</span>
              </button>
            }
          </div>
          <div class="comanda-pie"><button class="lista-btn" (click)="lista(c)">Pedido listo</button></div>
        </article>
      } @empty {
        <div class="vacio"><b>Cocina al día</b>Aquí aparecen los pedidos apenas el mesero los envía.</div>
      }
    </div>
  </div>`,
})
export class CocinaPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(AvisosService);
  readonly comandas = signal<Comanda[]>([]);
  readonly ahora = signal(Date.now());
  private tachados = signal<Set<string>>(new Set());

  constructor() {
    escucharCanales(['cocina'], () => this.cargar());
    const t = setInterval(() => this.ahora.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  }
  ngOnInit() { this.cargar(); }

  async cargar() {
    try { this.comandas.set(await this.api.get<Comanda[]>('/api/cocina')); }
    catch (e) { this.toast.error(mensaje(e)); }
  }

  min(c: Comanda) { return minutosDesde(c.enviadaEn, this.ahora()); }
  reloj(c: Comanda) { return cronometro(c.enviadaEn, this.ahora()); }
  tachado(id: string, i: number) { return this.tachados().has(id + ':' + i); }
  tachar(id: string, i: number) {
    this.tachados.update(s => { const n = new Set(s); const k = id + ':' + i; n.has(k) ? n.delete(k) : n.add(k); return n; });
  }

  async lista(c: Comanda) {
    try {
      await this.api.post(`/api/cocina/comandas/${c.id}/lista`);
      this.comandas.update(l => l.filter(x => x.id !== c.id));
      this.toast.mostrar(c.tipo === 'MESA' ? `Mesa ${c.mesa} lista, aviso enviado a ${c.mesero}` : `Domicilio de ${c.cliente} listo`,
        { texto: 'Deshacer', hacer: () => this.deshacer(c.id) });
    } catch (e) { this.toast.error(mensaje(e)); this.cargar(); }
  }

  async deshacer(id: string) {
    try { await this.api.post(`/api/cocina/comandas/${id}/deshacer`); this.cargar(); }
    catch (e) { this.toast.error(mensaje(e)); }
  }
}
