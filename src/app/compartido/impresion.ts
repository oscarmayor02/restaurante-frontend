import { Component, computed, inject } from '@angular/core';
import { PlataPipe } from '../core/formato';
import { ImpresionService } from '../core/impresion';

const METODO: Record<string, string> = { EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta', TRANSFERENCIA: 'Transferencia' };

/**
 * Lo que sale por la impresora térmica (80 mm). Solo se ve al imprimir.
 * Para que imprima directo sin el cuadro de diálogo, abrir Chrome en el PC de caja con --kiosk-printing.
 */
@Component({
  selector: 'app-impresion',
  imports: [PlataPipe],
  template: `
  <div id="impresion">
    @if (imp.documento(); as d) {
      @if (d.tipo === 'recibo') {
        @let r = d.recibo;
        @if (r.logo) { <img class="logo-recibo" [class.color]="r.logoColor" [src]="r.logo" alt=""> }
        <h2>{{ r.restaurante }}</h2>
        <div class="centro">
          @if (r.nit) { NIT {{ r.nit }}<br> }
          @if (r.direccionRestaurante) { {{ r.direccionRestaurante }}<br> }
          @if (r.telefono) { Tel. {{ r.telefono }}<br> }
          Recibo #{{ r.numero }}<br>{{ fechaHora(r.cobradoEn) }}
        </div>
        <div>{{ r.tipo === 'MESA' ? 'Mesa ' + r.mesa + (r.mesero ? ' · ' + r.mesero : '') : 'Domicilio · ' + r.cliente }}</div>
        @if (r.direccion) { <div>{{ r.direccion }}</div> }
        <div class="raya"></div>
        @for (i of r.items; track $index) {
          <div class="r"><span>{{ i.cantidad }} {{ i.nombre }}</span><span>{{ i.valor | plata }}</span></div>
        }
        <div class="raya"></div>
        <div class="r"><span>Subtotal</span><span>{{ r.subtotal | plata }}</span></div>
        @if (r.propina) { <div class="r"><span>Propina voluntaria</span><span>{{ r.propina | plata }}</span></div> }
        <div class="r grande"><span>TOTAL</span><span>{{ r.total | plata }}</span></div>
        <div class="r"><span>Pago</span><span>{{ metodo[r.metodo] }}</span></div>
        @if (r.recibido) {
          <div class="r"><span>Recibido</span><span>{{ r.recibido | plata }}</span></div>
          <div class="r"><span>Cambio</span><span>{{ r.cambio | plata }}</span></div>
        }
        <div class="raya"></div>
        <div class="centro">Atendió {{ r.cajero }}<br>¡Gracias por su visita!<br><small>{{ r.nota }}</small></div>
      } @else {
        @let s = d.resumen;
        <h2>{{ d.restaurante }}</h2>
        <div class="centro">Cierre del día<br>{{ s.desde }}</div>
        <div class="raya"></div>
        <div class="r"><span>Pedidos</span><span>{{ s.pedidos }}</span></div>
        <div class="r"><span>Vendido</span><span>{{ s.ventas | plata }}</span></div>
        <div class="r"><span>Propinas</span><span>{{ s.propinas | plata }}</span></div>
        <div class="r grande"><span>RECAUDADO</span><span>{{ s.recaudado | plata }}</span></div>
        <div class="raya"></div>
        @for (m of s.porMetodo; track m.metodo) {
          <div class="r"><span>{{ metodo[m.metodo] }} ({{ m.pagos }})</span><span>{{ m.valor | plata }}</span></div>
        }
        <div class="raya"></div>
        @for (m of s.porMesero; track m.mesero) {
          <div class="r"><span>{{ m.mesero }}</span><span>{{ m.ventas | plata }}</span></div>
          <div class="r obs"><span>propinas</span><span>{{ m.propinas | plata }}</span></div>
        }
        @if (s.anulaciones.length) {
          <div class="raya"></div>
          <div class="r"><span>Anulado ({{ s.anulaciones.length }})</span><span>-{{ anulado() | plata }}</span></div>
        }
        <div class="raya"></div>
        <div class="centro">Impreso {{ fechaHora(ahora()) }}</div>
      }
    }
  </div>`,
})
export class Impresion {
  readonly imp = inject(ImpresionService);
  readonly metodo = METODO;
  readonly anulado = computed(() => {
    const d = this.imp.documento();
    return d?.tipo === 'cierre' ? d.resumen.anulaciones.reduce((s, a) => s + Number(a.valor), 0) : 0;
  });
  ahora() { return new Date().toISOString(); }
  fechaHora(f: string) {
    return new Date(f).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
}
