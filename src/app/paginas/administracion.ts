import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiService, mensaje } from '../core/api';
import { AvisosService } from '../core/avisos';
import { escucharCanales } from '../core/escucha';
import { HoraPipe, PlataPipe } from '../core/formato';
import { ImpresionService } from '../core/impresion';
import { SesionService } from '../core/sesion';
import { Resumen } from '../core/tipos';

const METODO: Record<string, string> = { EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta', TRANSFERENCIA: 'Transferencia' };

@Component({
  selector: 'app-administracion',
  imports: [PlataPipe, HoraPipe],
  template: `
  <div class="lienzo">
    <div class="cabezote">
      <h2 class="titulo-vista">Cómo va el negocio</h2>
      @if (periodo() === 'dia' && r()) { <button class="chico azul" style="margin-left:auto" (click)="imprimirCierre()">Imprimir cierre del día</button> }
    </div>
    <p class="sub-vista">Se actualiza solo con cada cobro, sin esperar al cierre de la noche.</p>
    <div class="rango" role="tablist">
      @for (p of periodos; track p.v) { <button role="tab" [attr.aria-pressed]="periodo() === p.v" (click)="periodo.set(p.v)">{{ p.t }}</button> }
    </div>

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
  </div>`,
})
export class AdministracionPage {
  private api = inject(ApiService);
  private toast = inject(AvisosService);
  private impresion = inject(ImpresionService);
  private sesion = inject(SesionService);

  readonly metodo = METODO;
  readonly periodos = [{ v: 'dia', t: 'Hoy' }, { v: 'semana', t: 'Últimos 7 días' }, { v: 'mes', t: 'Este mes' }];
  readonly periodo = signal('dia');
  readonly r = signal<Resumen | null>(null);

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

  constructor() {
    effect(() => { this.periodo(); untracked(() => this.cargar()); });
    escucharCanales(['admin'], () => this.cargar());
  }

  async cargar() {
    try { this.r.set(await this.api.get<Resumen>('/api/reportes/resumen', { periodo: this.periodo() })); }
    catch (e) { this.toast.error(mensaje(e)); }
  }

  pct(v: number, total: number) { return Number(total) ? (Number(v) / Number(total)) * 100 : 0; }

  imprimirCierre() {
    this.impresion.imprimir({ tipo: 'cierre', resumen: this.r()!, restaurante: this.sesion.restaurante()?.nombre ?? '' });
  }
}
