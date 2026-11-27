import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, mensaje } from '../core/api';
import { AvisosService } from '../core/avisos';
import { PlataPipe } from '../core/formato';
import { SesionService } from '../core/sesion';

interface Fila { id: string; nombre: string; codigo: string; estado: string; mensualidad: number; diaCobro: number; saldoPendiente: number; equipos: number; ultimaVenta?: string; correoAdmin?: string; }
interface Cobro { id: string; restauranteId: string; restaurante: string; periodo: string; concepto: string; valor: number; estado: string; }

/** Tu panel: dar de alta restaurantes, cobrarles y suspender al que no pague. */
@Component({
  selector: 'app-plataforma-panel',
  imports: [FormsModule, PlataPipe],
  template: `
  <div class="shell">
    <header class="barra">
      <div class="marca"><b>Plataforma</b><span>{{ sesion.plataformaValida()?.nombre }}</span></div>
      <button class="chico linea" (click)="salir()">Salir</button>
    </header>
    <main class="escena"><div class="lienzo">
      <div class="cifras">
        <div class="cifra destacada"><span>Ingreso mensual</span><b>{{ ingreso() | plata }}</b><small>restaurantes activos</small></div>
        <div class="cifra"><span>Restaurantes</span><b>{{ filas().length }}</b><small>{{ activos() }} activos</small></div>
        <div class="cifra"><span>Por cobrar</span><b>{{ porCobrar() | plata }}</b></div>
      </div>

      <div class="panel">
        <h3>Restaurantes <button class="chico azul" style="margin-left:auto" (click)="abrirNuevo()">Nuevo restaurante</button></h3>
        <div class="desliza"><table class="tabla">
          <thead><tr><th>Restaurante</th><th>Estado</th><th style="text-align:right">Mensualidad</th><th style="text-align:right">Debe</th><th>Equipos</th><th>Última venta</th><th></th></tr></thead>
          <tbody>
            @for (r of filas(); track r.id) {
              <tr>
                <td><b>{{ r.nombre }}</b><br><span style="font-size:12.5px;color:var(--humo)">{{ r.correoAdmin }}</span></td>
                <td><select (change)="cambiarEstado(r, $any($event.target).value)" style="width:auto;padding:5px 8px" [attr.aria-label]="'Estado de ' + r.nombre">
                  @for (e of estados; track e.v) { <option [value]="e.v" [selected]="e.v === r.estado">{{ e.t }}</option> }
                </select></td>
                <td class="num">{{ r.mensualidad | plata }}</td>
                <td class="num" [style.color]="r.saldoPendiente > 0 ? 'var(--rojo)' : ''">{{ r.saldoPendiente | plata }}</td>
                <td class="num">{{ r.equipos }}</td>
                <td>{{ r.ultimaVenta ? fecha(r.ultimaVenta) : '—' }}</td>
                <td><button class="chico linea" (click)="restablecer(r)">Clave nueva</button></td>
              </tr>
            } @empty { <tr><td colspan="7" style="color:var(--humo)">Aún no hay restaurantes. Cree el primero.</td></tr> }
          </tbody>
        </table></div>
      </div>

      <div class="panel">
        <h3>Cobros</h3>
        <form class="fila-form" (ngSubmit)="generar()" style="margin-bottom:14px">
          <div class="campo"><label for="mes">Mes</label><input id="mes" name="mes" type="month" [(ngModel)]="mes"></div>
          <div class="campo"><button class="chico azul">Generar mensualidades del mes</button></div>
        </form>
        <div class="desliza"><table class="tabla">
          <thead><tr><th>Restaurante</th><th>Periodo</th><th>Concepto</th><th style="text-align:right">Valor</th><th></th></tr></thead>
          <tbody>
            @for (c of cobros(); track c.id) {
              <tr>
                <td>{{ c.restaurante }}</td><td>{{ c.periodo.slice(0, 7) }}</td><td>{{ c.concepto.toLowerCase() }}</td>
                <td class="num">{{ c.valor | plata }}</td>
                <td>@if (c.estado === 'PENDIENTE') { <button class="chico verde" (click)="pagado(c)">Pagó</button> } @else { <span class="estado">{{ c.estado.toLowerCase() }}</span> }</td>
              </tr>
            } @empty { <tr><td colspan="5" style="color:var(--humo)">No hay cobros todavía.</td></tr> }
          </tbody>
        </table></div>
        <form class="fila-form" (ngSubmit)="crearCobro()" style="margin-top:14px">
          <div class="campo"><label for="c-rest">Cobro extra a</label>
            <select id="c-rest" name="rest" [(ngModel)]="extra.restauranteId"><option value="">Elija…</option>@for (r of filas(); track r.id) { <option [value]="r.id">{{ r.nombre }}</option> }</select></div>
          <div class="campo"><label for="c-conc">Concepto</label>
            <select id="c-conc" name="conc" [(ngModel)]="extra.concepto"><option value="IMPLEMENTACION">Implementación</option><option value="OTRO">Otro</option></select></div>
          <div class="campo"><label for="c-valor">Valor</label><input id="c-valor" name="valor" inputmode="numeric" [(ngModel)]="extra.valor"></div>
          <div class="campo"><button class="chico linea" [disabled]="!extra.restauranteId || !extra.valor">Agregar cobro</button></div>
        </form>
      </div>
    </div></main>
  </div>

  @if (dialogo()) {
    <div class="velo" (click)="cerrar()"></div>
    <div class="dialogo" role="dialog" aria-modal="true">
      @if (credenciales(); as c) {
        <h3>{{ c.titulo }}</h3>
        <p class="para">Entregue estos datos al administrador. No se vuelven a mostrar.</p>
        <div class="credenciales">
          <div><span>Correo</span><b>{{ c.correo }}</b></div>
          <div><span>Clave temporal</span><b>{{ c.clave }}</b></div>
          <div><span>PIN temporal</span><b>{{ c.pin }}</b></div>
        </div>
        <p class="para">Al entrar la primera vez, el sistema le pide cambiar la clave.</p>
        <div class="acciones"><button class="b-brasa" (click)="cerrar()">Listo</button></div>
      } @else {
        <form (ngSubmit)="crear()">
          <h3>Nuevo restaurante</h3>
          <p class="para">Se crea con sus mesas y su administrador.</p>
          <div class="campo"><label for="n-nombre">Nombre</label><input id="n-nombre" name="nombre" [(ngModel)]="nuevo.nombre" (ngModelChange)="sugerirCodigo()"></div>
          <div class="campo"><label for="n-codigo">Código</label><input id="n-codigo" name="codigo" [(ngModel)]="nuevo.codigo">
            <p class="pista">Letras, números y guiones. Sirve para identificarlo en soporte.</p></div>
          <div class="fila-form">
            <div class="campo"><label for="n-mens">Mensualidad</label><input id="n-mens" name="mens" inputmode="numeric" [(ngModel)]="nuevo.mensualidad"></div>
            <div class="campo"><label for="n-mesas">Mesas</label><input id="n-mesas" name="mesas" type="number" min="1" [(ngModel)]="nuevo.mesas"></div>
            <div class="campo"><label for="n-estado">Empieza en</label>
              <select id="n-estado" name="estado" [(ngModel)]="nuevo.estado"><option value="PRUEBA">Prueba</option><option value="ACTIVO">Activo</option></select></div>
          </div>
          <div class="campo"><label for="n-admin">Nombre del administrador</label><input id="n-admin" name="admin" [(ngModel)]="nuevo.adminNombre"></div>
          <div class="campo"><label for="n-correo">Correo del administrador</label><input id="n-correo" name="correo" type="email" [(ngModel)]="nuevo.adminCorreo"></div>
          @if (error()) { <p class="error-campo">{{ error() }}</p> }
          <div class="acciones">
            <button type="button" class="b-linea" (click)="cerrar()">Cancelar</button>
            <button class="b-brasa">Crear restaurante</button>
          </div>
        </form>
      }
    </div>
  }`,
})
export class PlataformaPanelPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(AvisosService);
  private router = inject(Router);
  readonly sesion = inject(SesionService);

  readonly estados = [{ v: 'PRUEBA', t: 'Prueba' }, { v: 'ACTIVO', t: 'Activo' }, { v: 'SUSPENDIDO', t: 'Suspendido' }, { v: 'CANCELADO', t: 'Cancelado' }];
  readonly filas = signal<Fila[]>([]);
  readonly cobros = signal<Cobro[]>([]);
  readonly dialogo = signal(false);
  readonly credenciales = signal<{ titulo: string; correo: string; clave: string; pin: string } | null>(null);
  readonly error = signal('');
  readonly activos = computed(() => this.filas().filter(r => r.estado === 'ACTIVO').length);
  readonly ingreso = computed(() => this.filas().filter(r => r.estado === 'ACTIVO').reduce((s, r) => s + Number(r.mensualidad), 0));
  readonly porCobrar = computed(() => this.filas().reduce((s, r) => s + Number(r.saldoPendiente), 0));

  mes = new Date().toISOString().slice(0, 7);
  nuevo = this.vacio();
  extra = { restauranteId: '', concepto: 'IMPLEMENTACION', valor: '' };

  ngOnInit() { this.cargar(); }

  async cargar() {
    try {
      this.filas.set(await this.api.get<Fila[]>('/api/plataforma/restaurantes'));
      this.cobros.set(await this.api.get<Cobro[]>('/api/plataforma/cobros'));
    } catch (e) { this.toast.error(mensaje(e)); }
  }

  fecha(f: string) { return new Date(f).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }); }
  abrirNuevo() { this.nuevo = this.vacio(); this.error.set(''); this.credenciales.set(null); this.dialogo.set(true); }
  cerrar() { this.dialogo.set(false); this.credenciales.set(null); }
  sugerirCodigo() {
    this.nuevo.codigo = this.nuevo.nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  }

  async crear() {
    this.error.set('');
    try {
      const r = await this.api.post<any>('/api/plataforma/restaurantes', {
        ...this.nuevo, mensualidad: Number(String(this.nuevo.mensualidad).replace(/[^0-9]/g, '')) || 0,
      });
      this.credenciales.set({ titulo: this.nuevo.nombre + ' creado', correo: r.adminCorreo, clave: r.claveTemporal, pin: r.pinTemporal });
      this.cargar();
    } catch (e) { this.error.set(mensaje(e)); }
  }

  async cambiarEstado(r: Fila, estado: string) {
    if (estado === 'SUSPENDIDO' && !confirm(`¿Suspender ${r.nombre}? Sus equipos dejan de funcionar hasta que lo reactive.`)) { this.cargar(); return; }
    try { await this.api.patch('/api/plataforma/restaurantes/' + r.id, { estado }); this.toast.mostrar(`${r.nombre} quedó ${estado.toLowerCase()}`); }
    catch (e) { this.toast.error(mensaje(e)); }
    this.cargar();
  }

  async restablecer(r: Fila) {
    if (!confirm(`¿Crear clave y PIN nuevos para el administrador de ${r.nombre}?`)) return;
    try {
      const c = await this.api.post<any>(`/api/plataforma/restaurantes/${r.id}/restablecer-admin`);
      this.credenciales.set({ titulo: 'Clave nueva de ' + r.nombre, correo: r.correoAdmin ?? '', clave: c.claveTemporal, pin: c.pinTemporal });
      this.dialogo.set(true);
    } catch (e) { this.toast.error(mensaje(e)); }
  }

  async generar() {
    try {
      const r = await this.api.post<{ creados: number }>('/api/plataforma/cobros/generar', { periodo: this.mes });
      this.toast.mostrar(r.creados ? `${r.creados} mensualidades creadas` : 'Ese mes ya estaba generado');
      this.cargar();
    } catch (e) { this.toast.error(mensaje(e)); }
  }

  async pagado(c: Cobro) {
    try { await this.api.post(`/api/plataforma/cobros/${c.id}/pagado`); this.toast.mostrar(`${c.restaurante} pagó`); this.cargar(); }
    catch (e) { this.toast.error(mensaje(e)); }
  }

  async crearCobro() {
    try {
      await this.api.post('/api/plataforma/cobros', {
        restauranteId: this.extra.restauranteId, concepto: this.extra.concepto,
        valor: Number(String(this.extra.valor).replace(/[^0-9]/g, '')), periodo: this.mes,
      });
      this.extra.valor = '';
      this.toast.mostrar('Cobro agregado');
      this.cargar();
    } catch (e) { this.toast.error(mensaje(e)); }
  }

  salir() { this.sesion.fijarPlataforma(null); this.router.navigate(['/plataforma']); }

  private vacio() {
    return { nombre: '', codigo: '', mensualidad: '150000', mesas: 10, estado: 'PRUEBA', adminNombre: '', adminCorreo: '' };
  }
}
