import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService, mensaje } from '../core/api';
import { AvisosService } from '../core/avisos';
import { AvisosMesaService } from '../core/avisos-mesa';
import { escucharCanales } from '../core/escucha';
import { PlataPipe, minutosDesde, plata } from '../core/formato';
import { SesionService } from '../core/sesion';
import { ItemNuevo, ItemPedido, Mesa } from '../core/tipos';
import { HojaPedido } from '../compartido/hoja-pedido';

const TEXTO = { LIBRE: 'Libre', EN_COCINA: 'En cocina', LISTA: 'Lista para llevar', SERVIDA: 'Atendida' };
const CLASE = { LIBRE: 'mesa', EN_COCINA: 'mesa ocupada', LISTA: 'mesa lista', SERVIDA: 'mesa servida' };

@Component({
  selector: 'app-salon',
  imports: [PlataPipe, HojaPedido],
  template: `
  <div class="lienzo">
    <h2 class="titulo-vista">Salón</h2>
    <p class="sub-vista">{{ soloConsulta() ? 'Toque una mesa ocupada para ver su cuenta en caja.' : 'Toque una mesa para tomar o agregar al pedido.' }}</p>

    @if (!soloConsulta() && avisos.lista().length) {
      <div class="avisos">
        @for (a of avisos.lista(); track a.comandaId) {
          <div class="aviso-mesa" role="status">
            <div><b>Mesa {{ a.mesa }} lista para llevar</b>
              <span>Cocina avisó {{ hace(a.listaEn) }}{{ esAdmin() ? ', de ' + a.mesero : '' }}</span></div>
            <button class="chico verde" (click)="entregada(a.comandaId, a.mesa)">Ya la llevé</button>
          </div>
        }
      </div>
    }

    <div class="mesas">
      @for (m of mesas(); track m.numero) {
        <button [class]="clase[m.estado]" (click)="abrir(m)">
          <b>{{ m.numero }}</b>
          <span class="est">{{ texto[m.estado] }}</span>
          @if (m.estado !== 'LIBRE') { <span class="importe">{{ m.total | plata }}</span> }
        </button>
      } @empty {
        <div class="vacio"><b>{{ cargando() ? 'Cargando mesas…' : 'No hay mesas' }}</b></div>
      }
    </div>
  </div>

  @if (hoja(); as h) {
    <app-hoja-pedido [titulo]="'Mesa ' + h.numero" [apunte]="h.items.length ? 'Ya lleva ' + plata(h.total) : 'Mesa nueva'"
      [llevado]="h.items" [mesas]="mesas()" [mesaActual]="h.numero" [ocupado]="enviando()"
      (enviar)="enviar(h.numero, $event)" (cerrar)="hoja.set(null)" (mover)="mover(h.numero, $event)" />
  }`,
})
export class SalonPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(AvisosService);
  private sesion = inject(SesionService);
  private router = inject(Router);
  readonly avisos = inject(AvisosMesaService);

  readonly texto = TEXTO;
  readonly clase = CLASE;
  readonly plata = plata;
  readonly mesas = signal<Mesa[]>([]);
  readonly cargando = signal(true);
  readonly hoja = signal<{ numero: number; items: ItemPedido[]; total: number } | null>(null);
  readonly enviando = signal(false);
  readonly soloConsulta = computed(() => this.sesion.es('CAJA'));
  readonly esAdmin = computed(() => this.sesion.es('ADMIN'));

  constructor() { escucharCanales(['salon'], () => this.cargar()); }
  ngOnInit() { this.cargar(); }

  async cargar() {
    try { this.mesas.set(await this.api.get<Mesa[]>('/api/salon')); }
    catch (e) { this.toast.error(mensaje(e)); }
    finally { this.cargando.set(false); }
  }

  async abrir(m: Mesa) {
    if (this.soloConsulta()) {
      m.pedidoId ? this.router.navigate(['/app/caja']) : this.toast.mostrar('Los pedidos de mesa los toma el mesero');
      return;
    }
    try {
      const d = await this.api.get<{ items: ItemPedido[]; total: number }>('/api/salon/mesas/' + m.numero);
      this.hoja.set({ numero: m.numero, items: d.items, total: Number(d.total) });
    } catch (e) { this.toast.error(mensaje(e)); }
  }

  async enviar(numero: number, items: ItemNuevo[]) {
    this.enviando.set(true);
    try {
      const r = await this.api.post<{ estaciones: string }>(`/api/salon/mesas/${numero}/comandas`, { items });
      this.hoja.set(null);
      this.toast.mostrar(`Mesa ${numero} enviada a ${r.estaciones || 'cocina'}`);
      this.cargar();
    } catch (e) { this.toast.error(mensaje(e)); }
    finally { this.enviando.set(false); }
  }

  async mover(origen: number, destino: number) {
    try {
      const r = await this.api.post<{ resultado: string }>(`/api/salon/mesas/${origen}/mover`, { destino });
      this.hoja.set(null);
      this.toast.mostrar(r.resultado === 'JUNTADA' ? `La mesa ${origen} se juntó con la ${destino}` : `La mesa ${origen} pasó a la ${destino}`);
      this.cargar();
    } catch (e) { this.toast.error(mensaje(e)); }
  }

  async entregada(comandaId: string, mesa: number) {
    try {
      await this.api.post(`/api/salon/comandas/${comandaId}/entregada`);
      this.toast.mostrar(`Mesa ${mesa} servida`);
      this.avisos.cargar();
      this.cargar();
    } catch (e) { this.toast.error(mensaje(e)); }
  }

  hace(f: string) { const m = minutosDesde(f); return m < 1 ? 'ahora mismo' : `hace ${m} min`; }
}
