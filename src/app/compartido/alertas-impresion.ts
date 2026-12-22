import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ApiService, mensaje } from '../core/api';
import { AvisosService } from '../core/avisos';
import { HoraPipe } from '../core/formato';
import { SesionService } from '../core/sesion';
import { TiempoRealService } from '../core/tiempo-real';
import { ProblemaImpresion } from '../core/tipos';

/**
 * Franja roja arriba de la pantalla cuando una comanda no salió en papel
 * (impresora apagada, sin papel, o el PC del agente apagado). La ven meseros,
 * caja y administrador. Se revisa sola con cada novedad y cada 15 segundos.
 */
@Component({
  selector: 'app-alertas-impresion',
  imports: [HoraPipe],
  template: `
    @if (problemas().length) {
      <section class="alertas-imp" role="alert">
        @for (p of problemas(); track p.id) {
          <div class="alerta-imp">
            <div>
              <b>{{ p.titulo }} no salió en {{ p.estacion }}</b>
              <span>{{ explicar(p) }} · enviada {{ p.creadoEn | hora }}</span>
            </div>
            <button class="chico brasa" (click)="reintentar(p)" [disabled]="ocupado()">Reintentar</button>
            <button class="chico linea" (click)="descartar(p)" [disabled]="ocupado()"
                    title="Ya la llevé o la avisé a mano">Ya lo resolví</button>
          </div>
        }
      </section>
    }
  `,
})
export class AlertasImpresion {
  private api = inject(ApiService);
  private toast = inject(AvisosService);
  private sesion = inject(SesionService);
  readonly problemas = signal<ProblemaImpresion[]>([]);
  readonly ocupado = signal(false);

  constructor() {
    if (!this.sesion.es('MESERO', 'CAJA', 'ADMIN')) return;
    const tr = inject(TiempoRealService);
    let pendiente: ReturnType<typeof setTimeout> | undefined;
    const programar = () => { clearTimeout(pendiente); pendiente = setTimeout(() => this.cargar(), 300); };
    const bajas = [tr.escuchar('impresion', programar), tr.siReconecta(programar)];
    // Las demoras (PC del agente apagado) no generan aviso: se revisan cada 15 s
    const reloj = setInterval(() => document.visibilityState === 'visible' && this.cargar(), 15_000);
    this.cargar();
    inject(DestroyRef).onDestroy(() => { clearTimeout(pendiente); clearInterval(reloj); bajas.forEach((b) => b()); });
  }

  async cargar() {
    try { this.problemas.set(await this.api.get<ProblemaImpresion[]>('/api/impresiones/problemas')); }
    catch { /* sin conexión: se vuelve a intentar en el siguiente ciclo */ }
  }

  explicar(p: ProblemaImpresion) {
    if (p.estado === 'ERROR') return p.error || 'La impresora no respondió';
    return 'Todavía no se imprime. Revise que el PC de caja esté prendido y con internet';
  }

  async reintentar(p: ProblemaImpresion) {
    this.ocupado.set(true);
    try {
      await this.api.post(`/api/impresiones/${p.id}/reintentar`);
      this.toast.mostrar(`${p.titulo}: se volvió a enviar a ${p.estacion}`);
      this.problemas.update((l) => l.filter((x) => x.id !== p.id));
    } catch (e) { this.toast.error(mensaje(e)); }
    finally { this.ocupado.set(false); }
  }

  async descartar(p: ProblemaImpresion) {
    this.ocupado.set(true);
    try {
      await this.api.post(`/api/impresiones/${p.id}/descartar`);
      this.problemas.update((l) => l.filter((x) => x.id !== p.id));
    } catch (e) { this.toast.error(mensaje(e)); }
    finally { this.ocupado.set(false); }
  }
}
