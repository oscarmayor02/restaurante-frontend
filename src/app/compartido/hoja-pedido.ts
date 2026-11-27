import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CartaService } from '../core/carta';
import { PlataPipe } from '../core/formato';
import { ItemNuevo, ItemPedido, Mesa } from '../core/tipos';

interface Linea { cantidad: number; nota?: string; }

/**
 * Tomar pedido: la carta por categorías, cantidades, notas para cocina y lo que
 * la mesa ya lleva. La usan el salón y los domicilios.
 */
@Component({
  selector: 'app-hoja-pedido',
  imports: [FormsModule, PlataPipe],
  host: { '(document:keydown.escape)': 'escape()' },
  template: `
  <div class="hoja" role="dialog" aria-modal="true" [attr.aria-label]="titulo()">
    <div class="hoja-tapa">
      <button class="volver" (click)="cerrar.emit()" aria-label="Volver">←</button>
      <b>{{ titulo() }}</b>
      @if (mesas().length && llevado().length) {
        <button class="mover" (click)="moverAbierto.set(true)">Cambiar de mesa</button>
      }
      <span class="apunte">{{ apunte() }}</span>
    </div>

    @if (carta.carta(); as c) {
      <div class="categorias" role="tablist">
        @for (cat of c.categorias; track cat.id; let i = $index) {
          <button role="tab" [attr.aria-pressed]="i === catActiva()" (click)="catActiva.set(i)">{{ cat.nombre }}</button>
        }
      </div>
      <div class="platos">
        @for (p of c.categorias[catActiva()]?.productos ?? []; track p.id) {
          <div class="plato">
            <div class="plato-info"><b>{{ p.nombre }}</b><span>{{ p.precio | plata }}</span></div>
            <div class="contador">
              @if (borrador()[p.id]; as l) {
                <button (click)="cambiar(p.id, -1)" [attr.aria-label]="'Quitar ' + p.nombre">−</button>
                <span class="cantidad">{{ l.cantidad }}</span>
              }
              <button class="mas" (click)="cambiar(p.id, 1)" [attr.aria-label]="'Agregar ' + p.nombre">+</button>
            </div>
          </div>
        } @empty {
          <div class="vacio"><b>Esta categoría está vacía</b>Agregue productos en Ajustes.</div>
        }
      </div>
    } @else {
      <div class="platos"><div class="vacio"><b>Cargando la carta…</b></div></div>
    }

    <div class="cuenta">
      <div class="llevado">
        @for (i of llevado(); track i.id) {
          <div class="linea-item">
            <span class="c">{{ i.cantidad }}×</span>
            <span class="n">{{ i.nombre }}@if (i.nota) { <br><span class="nota-chip">{{ i.nota }}</span> }</span>
            <span class="p">{{ i.valor | plata }}</span>
          </div>
        }
        @for (l of lineas(); track l.id) {
          <div class="linea-item">
            <span class="c">{{ l.cantidad }}×</span>
            <span class="n">{{ l.nombre }}<br>
              @if (l.nota) { <span class="nota-chip">{{ l.nota }}</span> }
              <button class="agregar-nota" (click)="abrirNota(l.id)">{{ l.nota ? 'cambiar nota' : '+ nota para cocina' }}</button>
            </span>
            <span class="p">{{ l.valor | plata }}</span>
          </div>
        }
        @if (!llevado().length && !lineas().length) {
          <p class="pista">Toque + para agregar productos.</p>
        }
      </div>
      <div class="cuenta-total"><span>{{ contar() }} productos nuevos</span><b>{{ total() | plata }}</b></div>
      <button class="enviar" [disabled]="!lineas().length || ocupado()" (click)="confirmar()">
        {{ ocupado() ? 'Enviando…' : textoEnviar() }}
      </button>
    </div>
  </div>

  @if (notaDe(); as id) {
    <div class="velo" (click)="notaDe.set(null)"></div>
    <div class="dialogo" role="dialog" aria-modal="true">
      <h3>Nota para cocina</h3>
      <p class="para">{{ carta.producto(id)?.nombre }}</p>
      <div class="rapidas">
        @for (n of rapidas(); track n.id) {
          <button [class.puesta]="marcadas().has(n.texto)" (click)="alternar(n.texto)">{{ n.texto }}</button>
        }
      </div>
      <div class="campo">
        <label for="nota-libre">O escríbala usted</label>
        <textarea id="nota-libre" rows="2" [(ngModel)]="notaLibre" placeholder="Ejemplo: la salsa de la casa aparte"></textarea>
      </div>
      <div class="acciones">
        <button class="b-linea" (click)="notaDe.set(null)">Cancelar</button>
        <button class="b-brasa" (click)="guardarNota()">Poner la nota</button>
      </div>
    </div>
  }

  @if (moverAbierto()) {
    <div class="velo" (click)="moverAbierto.set(false)"></div>
    <div class="dialogo" role="dialog" aria-modal="true">
      <h3>Pasar la {{ titulo().toLowerCase() }} a otra</h3>
      <p class="para">El pedido y la cuenta se van completos. Si elige una mesa ocupada, las dos cuentas se juntan.</p>
      <div class="destinos">
        @for (m of destinos(); track m.numero) {
          <button [class.ocup]="m.estado !== 'LIBRE'" (click)="moverAbierto.set(false); mover.emit(m.numero)">
            <b>{{ m.numero }}</b><span>{{ m.estado === 'LIBRE' ? 'Libre' : 'Juntar' }}</span>
          </button>
        }
      </div>
      <div class="acciones"><button class="b-linea" (click)="moverAbierto.set(false)">Cancelar</button></div>
    </div>
  }`,
})
export class HojaPedido {
  readonly carta = inject(CartaService);

  readonly titulo = input.required<string>();
  readonly apunte = input('');
  readonly llevado = input<ItemPedido[]>([]);
  readonly textoEnviar = input('Enviar a cocina');
  readonly ocupado = input(false);
  /** Con las mesas del salón aparece "Cambiar de mesa". */
  readonly mesas = input<Mesa[]>([]);
  readonly mesaActual = input<number | null>(null);

  readonly enviar = output<ItemNuevo[]>();
  readonly cerrar = output<void>();
  readonly mover = output<number>();

  readonly catActiva = signal(0);
  readonly borrador = signal<Record<string, Linea>>({});
  readonly notaDe = signal<string | null>(null);
  readonly marcadas = signal<Set<string>>(new Set());
  readonly moverAbierto = signal(false);
  notaLibre = '';

  readonly lineas = computed(() => Object.entries(this.borrador()).map(([id, l]) => {
    const p = this.carta.producto(id);
    return { id, nombre: p?.nombre ?? '', cantidad: l.cantidad, nota: l.nota, valor: (p?.precio ?? 0) * l.cantidad };
  }));
  readonly contar = computed(() => this.lineas().reduce((s, l) => s + l.cantidad, 0));
  readonly total = computed(() =>
    this.llevado().reduce((s, i) => s + Number(i.valor), 0) + this.lineas().reduce((s, l) => s + l.valor, 0));
  readonly destinos = computed(() => this.mesas().filter(m => m.numero !== this.mesaActual()));
  readonly rapidas = computed(() => {
    const id = this.notaDe();
    const p = id ? this.carta.producto(id) : undefined;
    return p ? this.carta.notasPara(p.categoriaId) : [];
  });

  cambiar(id: string, delta: number) {
    this.borrador.update(b => {
      const n = { ...b };
      const cant = (n[id]?.cantidad ?? 0) + delta;
      if (cant <= 0) delete n[id];
      else n[id] = { ...n[id], cantidad: Math.min(cant, 99) };
      return n;
    });
  }

  abrirNota(id: string) {
    const partes = (this.borrador()[id]?.nota ?? '').split(',').map(s => s.trim()).filter(Boolean);
    const p = this.carta.producto(id);
    const textos = new Set((p ? this.carta.notasPara(p.categoriaId) : []).map(n => n.texto));
    this.marcadas.set(new Set(partes.filter(x => textos.has(x))));
    this.notaLibre = partes.filter(x => !textos.has(x)).join(', ');
    this.notaDe.set(id);
  }

  alternar(t: string) {
    this.marcadas.update(s => { const n = new Set(s); n.has(t) ? n.delete(t) : n.add(t); return n; });
  }

  guardarNota() {
    const id = this.notaDe()!;
    const nota = [...this.marcadas(), this.notaLibre.trim()].filter(Boolean).join(', ');
    this.borrador.update(b => ({ ...b, [id]: { ...b[id], nota: nota || undefined } }));
    this.notaDe.set(null);
  }

  confirmar() {
    this.enviar.emit(Object.entries(this.borrador()).map(([productoId, l]) => ({ productoId, cantidad: l.cantidad, nota: l.nota })));
  }

  escape() {
    if (this.notaDe()) this.notaDe.set(null);
    else if (this.moverAbierto()) this.moverAbierto.set(false);
    else this.cerrar.emit();
  }
}
