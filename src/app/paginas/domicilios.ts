import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, mensaje } from '../core/api';
import { AvisosService } from '../core/avisos';
import { escucharCanales } from '../core/escucha';
import { PlataPipe, minutosDesde } from '../core/formato';
import { SesionService } from '../core/sesion';
import { Domicilio, ItemNuevo } from '../core/tipos';
import { HojaPedido } from '../compartido/hoja-pedido';

@Component({
  selector: 'app-domicilios',
  imports: [FormsModule, PlataPipe, HojaPedido],
  template: `
  <div class="lienzo">
    <div class="cabezote">
      <h2 class="titulo-vista">Domicilios</h2>
      @if (puedeCrear()) { <button class="chico azul" style="margin-left:auto" (click)="nuevo()">Nuevo domicilio</button> }
    </div>
    <p class="sub-vista">El pedido que llega por WhatsApp se ingresa aquí y pasa directo a cocina.</p>

    <div class="rejilla">
      @for (d of lista(); track d.id) {
        <article class="domi" [class.entregado]="d.estadoEnvio === 'ENTREGADO'">
          <div class="domi-tapa"><b>{{ d.cliente }}</b><span class="hora">hace {{ hace(d.abiertoEn) }} min</span></div>
          @if (d.telefono) { <p>{{ d.telefono }}</p> }
          <p>{{ d.direccion }}</p>
          @if (d.pagoPrevisto) { <p>Paga con {{ d.pagoPrevisto.toLowerCase() }}{{ d.estado === 'COBRADO' ? ' (ya cobrado)' : '' }}</p> }
          @if (d.domiciliario) { <p>Lo lleva {{ d.domiciliario }}</p> }
          <div class="lista-platos">
            @for (i of d.items; track i.id) { <div>{{ i.cantidad }}× {{ i.nombre }}@if (i.nota) {<span style="color:var(--maiz)">, {{ i.nota }}</span>}</div> }
          </div>
          <div class="pie-tarjeta">
            <span class="valor">{{ d.total | plata }}</span>
            @switch (d.estadoEnvio) {
              @case ('EN_COCINA') {
                @if (d.enCocina) {
                  @if (puedeCrear() && d.estado === 'ABIERTO') { <button class="chico linea" (click)="agregar(d)">Agregar</button> }
                  <span class="etiqueta">En cocina</span>
                } @else { <button class="chico azul" (click)="estado(d, 'EN_CAMINO')">Salió</button> }
              }
              @case ('EN_CAMINO') { <button class="chico verde" (click)="estado(d, 'ENTREGADO')">Entregado</button> }
              @default { <span class="etiqueta">Entregado</span> }
            }
          </div>
        </article>
      } @empty {
        <div class="vacio"><b>Sin domicilios hoy</b>{{ puedeCrear() ? 'Toque "Nuevo domicilio" cuando llegue uno por WhatsApp.' : 'Aquí aparecen cuando caja los ingresa.' }}</div>
      }
    </div>
  </div>

  @if (formulario()) {
    <div class="velo" (click)="formulario.set(false)"></div>
    <form class="dialogo" role="dialog" aria-modal="true" (ngSubmit)="aPlatos()">
      <h3>Nuevo domicilio</h3>
      <p class="para">Los datos del cliente. Después se eligen los platos.</p>
      <div class="campo"><label for="d-cliente">Nombre</label><input id="d-cliente" name="cliente" [(ngModel)]="datos.cliente" autocomplete="off"></div>
      <div class="campo"><label for="d-tel">Teléfono</label><input id="d-tel" name="telefono" inputmode="tel" [(ngModel)]="datos.telefono" autocomplete="off"></div>
      <div class="campo"><label for="d-dir">Dirección</label><input id="d-dir" name="direccion" [(ngModel)]="datos.direccion" placeholder="Calle, número y barrio" autocomplete="off"></div>
      <div class="campo"><label for="d-pago">Cómo va a pagar</label>
        <select id="d-pago" name="pago" [(ngModel)]="datos.pagoPrevisto">
          <option value="EFECTIVO">Efectivo</option><option value="TRANSFERENCIA">Transferencia</option><option value="TARJETA">Datáfono</option>
        </select></div>
      <div class="acciones">
        <button type="button" class="b-linea" (click)="formulario.set(false)">Cancelar</button>
        <button class="b-brasa" [disabled]="!datos.cliente.trim() || !datos.direccion.trim()">Elegir los platos</button>
      </div>
    </form>
  }

  @if (hoja(); as h) {
    <app-hoja-pedido [titulo]="h.titulo" [apunte]="h.apunte" [ocupado]="enviando()"
      [textoEnviar]="h.agregarA ? 'Agregar al domicilio' : 'Enviar domicilio a cocina'"
      (enviar)="enviar($event)" (cerrar)="hoja.set(null)" />
  }`,
})
export class DomiciliosPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(AvisosService);
  private sesion = inject(SesionService);

  readonly lista = signal<Domicilio[]>([]);
  readonly formulario = signal(false);
  readonly hoja = signal<{ titulo: string; apunte: string; agregarA?: string } | null>(null);
  readonly enviando = signal(false);
  readonly puedeCrear = computed(() => this.sesion.es('CAJA', 'ADMIN'));
  datos = this.vacio();

  constructor() { escucharCanales(['domicilios'], () => this.cargar()); }
  ngOnInit() { this.cargar(); }

  async cargar() {
    try { this.lista.set(await this.api.get<Domicilio[]>('/api/domicilios')); }
    catch (e) { this.toast.error(mensaje(e)); }
  }

  nuevo() { this.datos = this.vacio(); this.formulario.set(true); }
  aPlatos() {
    this.formulario.set(false);
    this.hoja.set({ titulo: 'Domicilio · ' + this.datos.cliente.trim().split(' ')[0], apunte: this.datos.direccion });
  }
  agregar(d: Domicilio) { this.hoja.set({ titulo: 'Agregar a ' + d.cliente.split(' ')[0], apunte: d.direccion, agregarA: d.id }); }

  async enviar(items: ItemNuevo[]) {
    const h = this.hoja()!;
    this.enviando.set(true);
    try {
      if (h.agregarA) {
        const r = await this.api.post<{ estaciones: string }>(`/api/domicilios/${h.agregarA}/comandas`, { items });
        this.toast.mostrar(`Agregado y enviado a ${r.estaciones || 'cocina'}`);
      } else {
        const r = await this.api.post<{ estaciones: string }>('/api/domicilios', { ...this.datos, telefono: this.datos.telefono || null, items });
        this.toast.mostrar(`Domicilio de ${this.datos.cliente.split(' ')[0]} enviado a ${r.estaciones || 'cocina'}`);
      }
      this.hoja.set(null);
      this.cargar();
    } catch (e) { this.toast.error(mensaje(e)); }
    finally { this.enviando.set(false); }
  }

  async estado(d: Domicilio, estado: 'EN_CAMINO' | 'ENTREGADO') {
    try {
      await this.api.post(`/api/domicilios/${d.id}/estado`, { estado });
      this.toast.mostrar(estado === 'EN_CAMINO' ? `Domicilio de ${d.cliente.split(' ')[0]} en camino` : 'Domicilio entregado');
      this.cargar();
    } catch (e) { this.toast.error(mensaje(e)); }
  }

  hace(f: string) { return minutosDesde(f); }
  private vacio() { return { cliente: '', telefono: '', direccion: '', pagoPrevisto: 'EFECTIVO' }; }
}
