import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, mensaje } from '../core/api';
import { AvisosService } from '../core/avisos';
import { escucharCanales } from '../core/escucha';
import { HoraPipe, PlataPipe } from '../core/formato';
import { ImpresionService } from '../core/impresion';
import { SesionService } from '../core/sesion';
import { Movimiento, Resumen, VentaDetalle, VentaFila, Ventas } from '../core/tipos';

const METODO: Record<string, string> = { EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta', TRANSFERENCIA: 'Transferencia' };
type Vista = 'resumen' | 'ventas' | 'movimientos';

/** Fecha local AAAA-MM-DD (no UTC: a las 8 p. m. en Colombia ya sería "mañana" en UTC). */
function hoyLocal(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

@Component({
  selector: 'app-administracion',
  imports: [PlataPipe, HoraPipe, FormsModule],
  template: `
  <div class="lienzo">
    <div class="cabezote">
      <h2 class="titulo-vista">Cómo va el negocio</h2>
      <div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">
        @if (periodo() === 'dia' && r() && vista() === 'resumen') { <button class="chico azul" (click)="imprimirCierre()">Imprimir cierre del día</button> }
        <button class="chico linea" (click)="excel()" [disabled]="descargando()">{{ descargando() ? 'Preparando…' : 'Descargar Excel' }}</button>
      </div>
    </div>
    <p class="sub-vista">{{ textoRango() }}. Se actualiza solo con cada cobro.</p>

    <div class="rango" role="tablist" aria-label="Periodo">
      @for (p of periodos; track p.v) { <button role="tab" [attr.aria-pressed]="periodo() === p.v" (click)="elegirPeriodo(p.v)">{{ p.t }}</button> }
    </div>
    @if (periodo() === 'rango') {
      <form class="fechas" (ngSubmit)="aplicarFechas()">
        <label>Desde <input type="date" name="desde" [(ngModel)]="desdeTxt" [max]="hoy" required></label>
        <label>Hasta <input type="date" name="hasta" [(ngModel)]="hastaTxt" [max]="hoy" required></label>
        <button class="chico brasa">Ver</button>
      </form>
    }

    <div class="pestanas-aud" role="tablist" aria-label="Qué ver">
      <button role="tab" [attr.aria-selected]="vista() === 'resumen'" (click)="vista.set('resumen')">Resumen</button>
      <button role="tab" [attr.aria-selected]="vista() === 'ventas'" (click)="vista.set('ventas')">Ventas una por una</button>
      <button role="tab" [attr.aria-selected]="vista() === 'movimientos'" (click)="vista.set('movimientos')">Quién hizo qué</button>
    </div>

    @switch (vista()) {
    @case ('resumen') {
    @if (r(); as r) {
      <div class="cifras">
        <div class="cifra destacada"><span>Vendido</span><b>{{ r.ventas | plata }}</b><small>sin propinas</small></div>
        <div class="cifra"><span>Pedidos</span><b>{{ r.pedidos }}</b><small>{{ domicilios() }} a domicilio</small></div>
        <div class="cifra"><span>Ticket promedio</span><b>{{ r.ticketPromedio | plata }}</b></div>
        <div class="cifra"><span>Propinas</span><b>{{ r.propinas | plata }}</b><small>para repartir</small></div>
        <div class="cifra"><span>Mesas ocupadas</span><b>{{ r.ahora.mesasOcupadas }}</b><small>de {{ r.ahora.mesasTotal }}, ahora mismo</small></div>
      </div>

      @if (periodo() === 'dia' && r.porHora.length) {
        <div class="panel"><h3>Ventas por hora</h3>
          <div class="horas">
            @for (h of horas(); track h.hora) {
              <div class="hora-barra" [class.pico]="h.pico" [attr.title]="h.hora + ':00, ' + h.pedidos + ' pedidos'">
                <i [style.height.%]="h.alto"></i><span>{{ h.hora }}</span></div>
            }
          </div>
        </div>
      }

      <div class="dos-paneles">
        <div class="panel"><h3>Cómo pagaron</h3>
          @for (m of r.porMetodo; track m.metodo) {
            <div class="fila-dato"><div style="flex:1"><span class="nombre">{{ metodo[m.metodo] }}</span>
              <div class="proporcion"><i [style.width.%]="pct(m.valor, r.recaudado)"></i></div></div>
              <span class="plata">{{ m.valor | plata }}</span></div>
          } @empty { <p class="sub-vista">Todavía no hay cobros.</p> }
        </div>
        <div class="panel"><h3>Por categoría</h3>
          @for (c of r.porCategoria; track c.categoria) {
            <div class="fila-dato"><div style="flex:1"><span class="nombre">{{ c.categoria }}</span>
              <div class="proporcion"><i [style.width.%]="pct(c.valor, r.ventas)"></i></div></div>
              <span class="plata">{{ c.valor | plata }}</span></div>
          } @empty { <p class="sub-vista">Todavía no hay ventas.</p> }
        </div>
        <div class="panel"><h3>Los que más salen</h3>
          @for (p of r.masVendidos; track p.nombre; let i = $index) {
            <div class="fila-dato"><span class="puesto">{{ i + 1 }}</span><span class="nombre">{{ p.nombre }}</span>
              <span class="secundario">{{ p.cantidad }}</span><span class="plata">{{ p.valor | plata }}</span></div>
          } @empty { <p class="sub-vista">Todavía no hay ventas.</p> }
        </div>
        <div class="panel"><h3>Por mesero</h3>
          @for (m of r.porMesero; track m.mesero) {
            <div class="fila-dato"><span class="nombre">{{ m.mesero }}</span>
              <span class="secundario">{{ m.pedidos }} mesas</span><span class="plata">{{ m.ventas | plata }}</span></div>
          } @empty { <p class="sub-vista">Todavía no hay mesas cobradas.</p> }
        </div>
      </div>

      <div class="panel"><h3>Productos anulados <span class="apunte">{{ totalAnulado() | plata }}</span></h3>
        @for (a of r.anulaciones; track $index) {
          <div class="fila-dato">
            <span class="secundario">{{ a.fecha | hora }}</span>
            <span class="nombre">{{ a.cantidad }}× {{ a.producto }}{{ a.mesa ? ', mesa ' + a.mesa : '' }}<br>
              <span class="secundario" style="font-family:var(--fuente)">{{ a.motivo }}. Lo pidió {{ a.pidio }}, autorizó {{ a.autorizo }}.</span></span>
            <span class="plata" style="color:var(--rojo)">−{{ a.valor | plata }}</span>
          </div>
        } @empty { <p class="sub-vista">No se anuló nada en este periodo.</p> }
      </div>
    } @else {
      <div class="vacio"><b>Cargando…</b></div>
    }
    }

    @case ('ventas') {
      @if (v(); as v) {
        <div class="cifras">
          <div class="cifra destacada"><span>Recaudado</span><b>{{ sumaFiltrada().total | plata }}</b><small>con propinas</small></div>
          <div class="cifra"><span>Cuentas</span><b>{{ ventasFiltradas().length }}</b>@if (hayFiltro()) {<small>de {{ v.cuentas }}</small>}</div>
          <div class="cifra"><span>Vendido</span><b>{{ sumaFiltrada().subtotal | plata }}</b><small>sin propinas</small></div>
          <div class="cifra"><span>Propinas</span><b>{{ sumaFiltrada().propina | plata }}</b></div>
        </div>
        <div class="filtros-aud">
          <input type="search" placeholder="Buscar recibo, mesa o cliente" [(ngModel)]="buscar" aria-label="Buscar">
          <select [(ngModel)]="fMesero" aria-label="Mesero"><option value="">Todos los meseros</option>
            @for (m of meseros(); track m) { <option [value]="m">{{ m }}</option> }</select>
          <select [(ngModel)]="fCajero" aria-label="Quién cobró"><option value="">Cobró: todos</option>
            @for (m of cajeros(); track m) { <option [value]="m">{{ m }}</option> }</select>
          <select [(ngModel)]="fMetodo" aria-label="Método de pago"><option value="">Todos los pagos</option>
            @for (m of metodosLista; track m.v) { <option [value]="m.v">{{ m.t }}</option> }</select>
          <select [(ngModel)]="fTipo" aria-label="Tipo"><option value="">Mesas y domicilios</option>
            <option value="MESA">Solo mesas</option><option value="DOMICILIO">Solo domicilios</option></select>
          <label class="solo-anul"><input type="checkbox" [(ngModel)]="fAnulados"> Con anulaciones</label>
        </div>
        @if (v.recortado) { <p class="sub-vista">Se muestran las últimas {{ v.ventas.length }} cuentas. El Excel trae todas.</p> }
        <div class="panel" style="padding:6px 10px">
          <div class="desliza"><table class="tabla tabla-ventas">
            <thead><tr><th>Recibo</th><th>Cuándo</th><th>Mesa / cliente</th><th>Mesero</th><th>Cobró</th><th>Pago</th><th class="num">Total</th></tr></thead>
            <tbody>
              @for (x of ventasFiltradas(); track x.numero) {
                <tr (click)="abrir(x)" tabindex="0" (keydown.enter)="abrir(x)">
                  <td class="num" style="text-align:left">#{{ x.numero }}</td>
                  <td>{{ cuando(x.cobradoEn) }}</td>
                  <td>{{ x.tipo === 'MESA' ? 'Mesa ' + x.mesa : x.cliente }}
                    @if (x.tipo === 'DOMICILIO') { <span class="etiqueta dom">domicilio</span> }
                    @if (x.anulados > 0) { <span class="etiqueta anul">{{ x.anulados }} anulado{{ x.anulados > 1 ? 's' : '' }}</span> }</td>
                  <td>{{ x.mesero || '—' }}</td>
                  <td>{{ x.cajero }}</td>
                  <td>{{ metodo[x.metodo] }}</td>
                  <td class="num">{{ x.total | plata }}</td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="sub-vista" style="text-align:center;padding:30px">No hay ventas {{ hayFiltro() ? 'con esos filtros' : 'en este periodo' }}.</td></tr>
              }
            </tbody>
          </table></div>
        </div>
      } @else { <div class="vacio"><b>Cargando…</b></div> }
    }

    @case ('movimientos') {
      <div class="filtros-aud">
        <input type="search" placeholder="Buscar (ej. mesa 5, recibo #12, Gaseosa)" [(ngModel)]="buscarMov" aria-label="Buscar movimiento">
        <select [(ngModel)]="fQuien" aria-label="Quién"><option value="">Todas las personas</option>
          @for (q of personas(); track q) { <option [value]="q">{{ q }}</option> }</select>
      </div>
      <div class="rango" role="group" aria-label="Tipo de movimiento">
        @for (t of tiposMov; track t) {
          <button [attr.aria-pressed]="fTipoMov() === t" (click)="fTipoMov.set(fTipoMov() === t ? '' : t)">{{ t }}</button>
        }
      </div>
      <div class="panel" style="padding:8px 16px">
        @for (m of movsFiltrados(); track $index) {
          <div class="mov" [attr.data-tipo]="m.tipo">
            <span class="mov-hora">{{ cuando(m.fecha) }}</span>
            <span class="mov-quien">{{ m.quien }}</span>
            <span class="mov-texto">{{ m.texto }}</span>
          </div>
        } @empty { <p class="sub-vista" style="padding:20px 0;text-align:center">{{ movs() ? 'No hay movimientos con esos filtros.' : 'Cargando…' }}</p> }
      </div>
      @if (movs()?.length === 3000) { <p class="sub-vista">Se muestran los últimos 3.000. El Excel trae todos.</p> }
    }
    }
  </div>

  @if (detalle(); as d) {
    <div class="velo" (click)="detalle.set(null)"></div>
    <div class="dialogo dialogo-venta" role="dialog" aria-modal="true" aria-label="Detalle de la venta">
      <h3>Recibo #{{ d.numero }} · {{ d.tipo === 'MESA' ? 'Mesa ' + d.mesa : 'Domicilio' }}</h3>
      <p class="para">{{ fechaLarga(d.cobradoEn) }} · cobró {{ d.cajero }} · {{ metodo[d.metodo] }}
        {{ d.mesero ? '· atendió ' + d.mesero : '' }}{{ d.cliente ? '· ' + d.cliente : '' }}</p>
      @for (i of d.items; track $index) {
        <div class="fila-dato"><span class="secundario">{{ i.cantidad }}×</span><span class="nombre">{{ i.nombre }}</span><span class="plata">{{ i.valor | plata }}</span></div>
      }
      <div class="fila-dato"><span class="nombre">Subtotal</span><span class="plata">{{ d.subtotal | plata }}</span></div>
      @if (d.propina) { <div class="fila-dato"><span class="nombre">Propina</span><span class="plata">{{ d.propina | plata }}</span></div> }
      <div class="fila-dato"><span class="nombre" style="font-size:17px">Total</span><span class="plata" style="font-size:17px">{{ d.total | plata }}</span></div>
      @if (d.recibido) { <p class="para" style="margin:6px 0 0">Pagó con {{ d.recibido | plata }}, cambio {{ d.cambio | plata }}.</p> }

      <h4 class="sub-det">Cómo se pidió</h4>
      @for (x of d.rondas; track x.ronda) {
        <p class="para" style="margin-bottom:4px">{{ x.ronda === 1 ? 'Pedido' : 'Adición ' + (x.ronda - 1) }} a las {{ x.enviadaEn | hora }} por {{ x.enviadaPor || '—' }}{{ x.estaciones ? ' → ' + x.estaciones : '' }}</p>
      }
      @if (d.anulaciones.length) {
        <h4 class="sub-det" style="color:var(--rojo)">Anulaciones</h4>
        @for (a of d.anulaciones; track $index) {
          <p class="para" style="margin-bottom:4px">{{ a.cantidad }}× {{ a.producto }} ({{ a.valor | plata }}) a las {{ a.fecha | hora }}: {{ a.motivo }}. Lo pidió {{ a.pidio }}, autorizó {{ a.autorizo }}.</p>
        }
      }
      @if (d.reimpresiones) { <p class="para">Este recibo se ha reimpreso {{ d.reimpresiones }} {{ d.reimpresiones === 1 ? 'vez' : 'veces' }}.</p> }
      <div class="acciones">
        <button class="b-linea" (click)="detalle.set(null)">Cerrar</button>
        <button class="b-brasa" (click)="reimprimir(d)">Reimprimir recibo</button>
      </div>
    </div>
  }`,
})
export class AdministracionPage {
  private api = inject(ApiService);
  private toast = inject(AvisosService);
  private impresion = inject(ImpresionService);
  private sesion = inject(SesionService);

  readonly metodo = METODO;
  readonly metodosLista = Object.entries(METODO).map(([v, t]) => ({ v, t }));
  readonly periodos = [{ v: 'dia', t: 'Hoy' }, { v: 'semana', t: 'Últimos 7 días' }, { v: 'mes', t: 'Este mes' }, { v: 'rango', t: 'Elegir fechas' }];
  readonly tiposMov = ['Cobros', 'Anulaciones', 'Pedidos y mesas', 'Domicilios', 'Entradas', 'Configuración'];
  readonly hoy = hoyLocal();

  readonly periodo = signal('dia');
  readonly vista = signal<Vista>('resumen');
  /** Fechas aplicadas (las de los campos solo cuentan al tocar "Ver"). */
  readonly rangoAplicado = signal<{ desde: string; hasta: string }>({ desde: hoyLocal(), hasta: hoyLocal() });
  desdeTxt = hoyLocal(new Date(Date.now() - 6 * 864e5));
  hastaTxt = hoyLocal();

  readonly r = signal<Resumen | null>(null);
  readonly v = signal<Ventas | null>(null);
  readonly movs = signal<Movimiento[] | null>(null);
  readonly detalle = signal<VentaDetalle | null>(null);
  readonly descargando = signal(false);

  // Filtros de ventas (se guardan como señales para que las listas se recalculen)
  private readonly _buscar = signal(''); get buscar() { return this._buscar(); } set buscar(x: string) { this._buscar.set(x); }
  private readonly _mesero = signal(''); get fMesero() { return this._mesero(); } set fMesero(x: string) { this._mesero.set(x); }
  private readonly _cajero = signal(''); get fCajero() { return this._cajero(); } set fCajero(x: string) { this._cajero.set(x); }
  private readonly _metodo = signal(''); get fMetodo() { return this._metodo(); } set fMetodo(x: string) { this._metodo.set(x); }
  private readonly _tipo = signal(''); get fTipo() { return this._tipo(); } set fTipo(x: string) { this._tipo.set(x); }
  private readonly _anul = signal(false); get fAnulados() { return this._anul(); } set fAnulados(x: boolean) { this._anul.set(x); }
  // Filtros de movimientos
  private readonly _buscarMov = signal(''); get buscarMov() { return this._buscarMov(); } set buscarMov(x: string) { this._buscarMov.set(x); }
  private readonly _quien = signal(''); get fQuien() { return this._quien(); } set fQuien(x: string) { this._quien.set(x); }
  readonly fTipoMov = signal('');

  readonly domicilios = computed(() => this.r()?.porTipo.find(t => t.tipo === 'DOMICILIO')?.pedidos ?? 0);
  readonly totalAnulado = computed(() => this.r()?.anulaciones.reduce((s, a) => s + Number(a.valor), 0) ?? 0);
  readonly horas = computed(() => {
    const ph = this.r()?.porHora ?? [];
    if (!ph.length) return [];
    const max = Math.max(...ph.map(h => Number(h.ventas)));
    const desde = Math.min(...ph.map(h => h.hora)), hasta = Math.max(...ph.map(h => h.hora));
    const salida: { hora: number; pedidos: number; alto: number; pico: boolean }[] = [];
    for (let h = desde; h <= hasta; h++) {
      const d = ph.find(x => x.hora === h);
      const v = Number(d?.ventas ?? 0);
      salida.push({ hora: h, pedidos: Number(d?.pedidos ?? 0), alto: max ? Math.max(2, (v / max) * 100) : 2, pico: v === max && v > 0 });
    }
    return salida;
  });

  readonly meseros = computed(() => unicos(this.v()?.ventas.map(x => x.mesero)));
  readonly cajeros = computed(() => unicos(this.v()?.ventas.map(x => x.cajero)));
  readonly hayFiltro = computed(() => !!(this._buscar() || this._mesero() || this._cajero() || this._metodo() || this._tipo() || this._anul()));
  readonly ventasFiltradas = computed<VentaFila[]>(() => {
    const lista = this.v()?.ventas ?? [];
    const q = sinTildes(this._buscar().trim().replace(/^#/, ''));
    return lista.filter(x =>
      (!this._mesero() || x.mesero === this._mesero()) &&
      (!this._cajero() || x.cajero === this._cajero()) &&
      (!this._metodo() || x.metodo === this._metodo()) &&
      (!this._tipo() || x.tipo === this._tipo()) &&
      (!this._anul() || x.anulados > 0) &&
      (!q || String(x.numero) === q || sinTildes(x.tipo === 'MESA' ? 'mesa ' + x.mesa : (x.cliente ?? '')).includes(q)
          || (x.tipo === 'MESA' && String(x.mesa) === q)));
  });
  readonly sumaFiltrada = computed(() => this.ventasFiltradas().reduce(
    (s, x) => ({ total: s.total + Number(x.total), subtotal: s.subtotal + Number(x.subtotal), propina: s.propina + Number(x.propina) }),
    { total: 0, subtotal: 0, propina: 0 }));

  readonly personas = computed(() => unicos(this.movs()?.map(m => m.quien)));
  readonly movsFiltrados = computed(() => {
    const q = sinTildes(this._buscarMov().trim());
    return (this.movs() ?? []).filter(m =>
      (!this.fTipoMov() || m.tipo === this.fTipoMov()) &&
      (!this._quien() || m.quien === this._quien()) &&
      (!q || sinTildes(m.texto + ' ' + m.quien).includes(q)));
  });

  readonly textoRango = computed(() => {
    const p = this.periodo();
    if (p === 'dia') return 'Hoy';
    if (p === 'semana') return 'Últimos 7 días';
    if (p === 'mes') return 'Este mes';
    const { desde, hasta } = this.rangoAplicado();
    return desde === hasta ? `El ${fechaCorta(desde)}` : `Del ${fechaCorta(desde)} al ${fechaCorta(hasta)}`;
  });

  constructor() {
    effect(() => { this.periodo(); this.rangoAplicado(); this.vista(); untracked(() => this.cargar()); });
    escucharCanales(['admin'], () => this.cargar());
  }

  private params(): Record<string, string> {
    const p = this.periodo();
    return p === 'rango' ? { periodo: p, ...this.rangoAplicado() } : { periodo: p };
  }

  elegirPeriodo(p: string) {
    this.periodo.set(p);
    if (p === 'rango') this.aplicarFechas();
  }

  aplicarFechas() {
    if (!this.desdeTxt || !this.hastaTxt) { this.toast.error('Elija las dos fechas'); return; }
    if (this.hastaTxt < this.desdeTxt) { this.toast.error('La fecha final es antes de la inicial'); return; }
    this.rangoAplicado.set({ desde: this.desdeTxt, hasta: this.hastaTxt });
  }

  async cargar() {
    const vista = this.vista();
    try {
      if (vista === 'resumen') this.r.set(await this.api.get<Resumen>('/api/reportes/resumen', this.params()));
      else if (vista === 'ventas') this.v.set(await this.api.get<Ventas>('/api/reportes/ventas', this.params()));
      else this.movs.set(await this.api.get<Movimiento[]>('/api/reportes/movimientos', this.params()));
    } catch (e) { this.toast.error(mensaje(e)); }
  }

  async abrir(x: VentaFila) {
    try { this.detalle.set(await this.api.get<VentaDetalle>('/api/reportes/ventas/' + x.numero)); }
    catch (e) { this.toast.error(mensaje(e)); }
  }

  async reimprimir(d: VentaDetalle) {
    try {
      const r = await this.api.post<VentaDetalle>(`/api/reportes/ventas/${d.numero}/reimpresion`);
      this.detalle.set(null);
      this.impresion.imprimir({ tipo: 'recibo', recibo: r });
    } catch (e) { this.toast.error(mensaje(e)); }
  }

  async excel() {
    this.descargando.set(true);
    try { await this.api.descargar('/api/reportes/excel', this.params(), 'ventas.xlsx'); }
    catch (e) { this.toast.error(mensaje(e)); }
    finally { this.descargando.set(false); }
  }

  pct(v: number, total: number) { return Number(total) ? (Number(v) / Number(total)) * 100 : 0; }

  /** Hora sola si es un solo día; si no, fecha y hora. */
  cuando(f: string) {
    const d = new Date(f);
    const hora = d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
    return this.periodo() === 'dia' || (this.periodo() === 'rango' && this.rangoAplicado().desde === this.rangoAplicado().hasta)
      ? hora : `${d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })} ${hora}`;
  }
  fechaLarga(f: string) {
    return new Date(f).toLocaleString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  imprimirCierre() {
    this.impresion.imprimir({ tipo: 'cierre', resumen: this.r()!, restaurante: this.sesion.restaurante()?.nombre ?? '' });
  }
}

function unicos(xs: (string | undefined | null)[] | undefined): string[] {
  return [...new Set((xs ?? []).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'es'));
}
function sinTildes(s: string) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function fechaCorta(iso: string) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
}
