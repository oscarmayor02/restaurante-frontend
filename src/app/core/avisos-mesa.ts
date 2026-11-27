import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api';
import { AvisosService } from './avisos';
import { SesionService } from './sesion';
import { TiempoRealService } from './tiempo-real';
import { AvisoMesa } from './tipos';

/** "Mesa 2 lista para llevar": los avisos que cocina le manda a cada mesero. */
@Injectable({ providedIn: 'root' })
export class AvisosMesaService {
  private api = inject(ApiService);
  private sesion = inject(SesionService);
  private tr = inject(TiempoRealService);
  private toast = inject(AvisosService);
  readonly lista = signal<AvisoMesa[]>([]);
  private bajas: (() => void)[] = [];

  iniciar() {
    if (!this.sesion.es('MESERO', 'ADMIN') || this.bajas.length) return;
    const u = this.sesion.usuario()!;
    this.cargar();
    this.bajas.push(this.tr.escuchar('salon', () => this.cargar()));
    this.bajas.push(this.tr.siReconecta(() => this.cargar()));
    if (u.rol === 'MESERO') {
      this.bajas.push(this.tr.escuchar('mesero/' + u.sub, m => {
        this.cargar();
        this.toast.mostrar(`Mesa ${m.mesa} lista para llevar`);
        try { navigator.vibrate?.([180, 80, 180]); } catch { /* no todos vibran */ }
      }));
    }
  }

  detener() { this.bajas.forEach(b => b()); this.bajas = []; this.lista.set([]); }

  async cargar() {
    try { this.lista.set(await this.api.get<AvisoMesa[]>('/api/salon/avisos')); } catch { /* reintenta con el próximo aviso */ }
  }
}
