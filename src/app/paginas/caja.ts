import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, mensaje } from '../core/api';
import { AvisosService } from '../core/avisos';
import { escucharCanales } from '../core/escucha';
import { HoraPipe, PlataPipe, plata } from '../core/formato';
import { ImpresionService } from '../core/impresion';
import { Cuenta, ItemPedido, Recibo } from '../core/tipos';
import { TecladoPin } from '../compartido/teclado-pin';

const METODOS = [{ v: 'EFECTIVO', t: 'Efectivo' }, { v: 'TARJETA', t: 'Tarjeta' }, { v: 'TRANSFERENCIA', t: 'Transferencia' }];
const MOTIVOS = ['Error al tomar el pedido', 'El cliente cambió de opinión', 'Plato devuelto', 'Cortesía de la casa'];

@Component({
  selector: 'app-caja',
  imports: [FormsModule, PlataPipe, HoraPipe, TecladoPin],
  template: `
  <div class="lienzo">
    <div class="cabezote">
      <h2 class="titulo-vista">Caja</h2>
      <form style="margin-left:auto;display:flex;gap:8px" (ngSubmit)="reimprimir()">
        <input name="rec" [(ngModel)]="numeroReimprimir" inputmode="numeric" placeholder="Recibo #" style="width:110px" aria-label="Número de recibo">
        <button class="chico linea" [disabled]="!numeroReimprimir">Reimprimir</button>
      </form>
    </div>
    <p class="sub-vista">La cuenta de cada mesa se arma sola con lo que pidió el mesero.</p>

    <div class="tarjetas">
      @for (c of cuentas(); track c.id) {
        <article class="cuenta-mesa">
          <h4>{{ c.tipo === 'MESA' ? 'Mesa ' + c.mesa : 'Domicilio · ' + c.cliente }}</h4>
          <p class="abierta">Abierta {{ c.abiertoEn | hora }}{{ c.mesero ? ', atiende ' + c.mesero : '' }}</p>
          @for (i of c.items; track i.id) {
            <div class="detalle-fila" [class.anulada]="i.anulado">
              <span class="c">{{ i.cantidad }}×</span>
              <span class="n">{{ i.nombre }}@if (i.nota) { <span class="obs">{{ i.nota }}</span> }</span>
              <span class="p">{{ i.valor | plata }}</span>
              @if (!i.anulado) { <button class="anular" (click)="abrirAnular(i)" [attr.aria-label]="'Anular ' + i.nombre">×</button> }
            </div>
          }
          <div class="sumas">
            <div class="suma"><span>Subtotal</span><span>{{ c.subtotal | plata }}</span></div>
            @if (c.propinaSugerida) { <div class="suma"><span>Propina sugerida</span><span>{{ c.propinaSugerida | plata }}</span></div> }
            <div class="suma grande"><span>Total</span><span>{{ c.subtotal + c.propinaSugerida | plata }}</span></div>
          </div>
          <button class="enviar" style="margin-top:12px" [disabled]="!c.subtotal" (click)="abrirCobro(c)">Cobrar</button>
        </article>
      } @empty {
        <div class="vacio"><b>No hay cuentas abiertas</b>Cuando un mesero envíe un pedido, la cuenta aparece aquí.</div>
      }
    </div>
  </div>

  @if (cobro(); as c) {
    <div class="velo" (click)="cobro.set(null)"></div>
    <div class="dialogo" role="dialog" aria-modal="true">
      <h3>Cobrar {{ c.tipo === 'MESA' ? 'mesa ' + c.mesa : 'domicilio' }}</h3>
      <p class="para">Subtotal {{ c.subtotal | plata }}</p>
      <div class="metodos">
        @for (m of metodos; track m.v) { <button [attr.aria-pressed]="metodo() === m.v" (click)="metodo.set(m.v)">{{ m.t }}</button> }
      </div>
      <div class="campo"><label for="propina">Propina</label>
        <input id="propina" inputmode="numeric" [ngModel]="propina()" (ngModelChange)="propina.set(numero($event))" style="font-family:var(--mono)">
        <p class="pista">Sugerida: {{ c.propinaSugerida | plata }}. Es voluntaria.</p></div>
      @if (metodo() === 'EFECTIVO') {
        <div class="campo"><label for="recibido">Con cuánto paga</label>
          <input id="recibido" inputmode="numeric" [ngModel]="recibido()" (ngModelChange)="recibido.set(numero($event) || null)" style="font-family:var(--mono)">
          @if (cambio() !== null) { <p class="pista">{{ cambio()! >= 0 ? 'Cambio: ' + plata(cambio()!) : 'No alcanza para el total' }}</p> }</div>
      }
      <div class="suma grande"><span>Total</span><span>{{ totalCobro() | plata }}</span></div>
      <div class="acciones">
        <button class="b-linea" (click)="cobro.set(null)">Cancelar</button>
        <button class="b-brasa" [disabled]="ocupado() || (cambio() !== null && cambio()! < 0)" (click)="cobrar(c)">
          {{ ocupado() ? 'Cobrando…' : 'Cobrar e imprimir recibo' }}</button>
      </div>
    </div>
  }

  @if (anulando(); as i) {
    <div class="velo" (click)="anulando.set(null)"></div>
    <div class="dialogo" role="dialog" aria-modal="true">
      <h3>Anular {{ i.cantidad }}× {{ i.nombre }}</h3>
      <p class="para">{{ i.valor | plata }}. Queda registrado quién lo pidió, quién lo autorizó y por qué.</p>
      <div class="campo"><label for="motivo">Motivo</label>
        <select id="motivo" [(ngModel)]="motivo">@for (m of motivos; track m) { <option>{{ m }}</option> }</select></div>
      <p style="font-size:13.5px;font-weight:600;margin-bottom:8px">PIN del administrador</p>
      <app-teclado-pin [error]="errorPin()" (completo)="anular(i, $event)" />
      <div class="acciones"><button class="b-linea" (click)="anulando.set(null)">Cancelar</button></div>
    </div>
  }`,
})
export class CajaPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(AvisosService);
  private impresion = inject(ImpresionService);

  readonly metodos = METODOS;
  readonly motivos = MOTIVOS;
  readonly plata = plata;
  readonly cuentas = signal<Cuenta[]>([]);
  readonly cobro = signal<Cuenta | null>(null);
  readonly metodo = signal('EFECTIVO');
  readonly propina = signal(0);
  readonly recibido = signal<number | null>(null);
  readonly ocupado = signal(false);
  readonly anulando = signal<ItemPedido | null>(null);
  readonly errorPin = signal('');
  motivo = MOTIVOS[0];
  numeroReimprimir = '';

  readonly totalCobro = computed(() => Number(this.cobro()?.subtotal ?? 0) + this.propina());
  readonly cambio = computed(() => {
    const r = this.recibido();
    return this.metodo() === 'EFECTIVO' && r ? r - this.totalCobro() : null;
  });

  constructor() { escucharCanales(['caja'], () => this.cargar()); }
  ngOnInit() { this.cargar(); }

  async cargar() {
    try { this.cuentas.set(await this.api.get<Cuenta[]>('/api/caja/cuentas')); }
    catch (e) { this.toast.error(mensaje(e)); }
  }

  numero(v: unknown) { return Number(String(v ?? '').replace(/[^0-9]/g, '')) || 0; }

  abrirCobro(c: Cuenta) {
    this.metodo.set(c.pagoPrevisto ?? 'EFECTIVO');
    this.propina.set(Number(c.propinaSugerida));
    this.recibido.set(null);
    this.cobro.set(c);
  }

  async cobrar(c: Cuenta) {
    this.ocupado.set(true);
    try {
      const r = await this.api.post<Recibo>(`/api/caja/pedidos/${c.id}/cobrar`, {
        metodo: this.metodo(), propina: this.propina(),
        recibido: this.metodo() === 'EFECTIVO' ? this.recibido() : null,
      });
      this.cobro.set(null);
      this.impresion.imprimir({ tipo: 'recibo', recibo: r });
      this.toast.mostrar(`Recibo #${r.numero} cobrado`);
      this.cargar();
    } catch (e) { this.toast.error(mensaje(e)); }
    finally { this.ocupado.set(false); }
  }

  async reimprimir() {
    try {
      const r = await this.api.get<Recibo>('/api/caja/recibos/' + this.numero(this.numeroReimprimir));
      this.impresion.imprimir({ tipo: 'recibo', recibo: r });
      this.numeroReimprimir = '';
    } catch (e) { this.toast.error(mensaje(e)); }
  }

  abrirAnular(i: ItemPedido) { this.errorPin.set(''); this.motivo = MOTIVOS[0]; this.anulando.set(i); }

  async anular(i: ItemPedido, pin: string) {
    this.errorPin.set('');
    try {
      const r = await this.api.post<{ anulado: string; autorizo: string }>(`/api/items/${i.id}/anular`, { motivo: this.motivo, pin });
      this.anulando.set(null);
      this.toast.mostrar(`${r.anulado} anulado, autorizó ${r.autorizo}`);
      this.cargar();
    } catch (e) { this.errorPin.set(mensaje(e)); }
  }
}
