import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, mensaje } from '../core/api';
import { AvisosService } from '../core/avisos';
import { HoraPipe } from '../core/formato';
import { SesionService } from '../core/sesion';
import { Carta, Categoria, Empleado, Equipo, NOMBRE_ROL, Producto, Rol } from '../core/tipos';

type Seccion = 'restaurante' | 'empleados' | 'carta' | 'equipos';

@Component({
  selector: 'app-ajustes',
  imports: [FormsModule, HoraPipe],
  template: `
  <div class="lienzo" style="max-width:880px">
    <h2 class="titulo-vista">Ajustes</h2>
    <p class="sub-vista">Los cambios se ven al instante en todos los equipos del restaurante.</p>
    <div class="rango" role="tablist">
      @for (s of secciones; track s.v) { <button role="tab" [attr.aria-pressed]="seccion() === s.v" (click)="ir(s.v)">{{ s.t }}</button> }
    </div>

    @switch (seccion()) {
      @case ('restaurante') {
        @if (restListo()) {
          <form class="panel" (ngSubmit)="guardarRestaurante()">
            <h3>El negocio</h3>
            <div class="fila-form">
              <div class="campo"><label for="r-nombre">Nombre</label><input id="r-nombre" name="nombre" [(ngModel)]="rest.nombre"></div>
              <div class="campo"><label for="r-propina">Propina sugerida (%)</label><input id="r-propina" name="propina" type="number" min="0" max="30" [(ngModel)]="rest.propinaPct"></div>
              <div class="campo"><label for="r-color">Color de marca</label><input id="r-color" name="color" type="color" [(ngModel)]="rest.colorMarca" style="height:44px;padding:4px"></div>
            </div>
            <div class="fila-form">
              <div class="campo"><label for="r-nit">NIT</label><input id="r-nit" name="nit" [(ngModel)]="rest.nit"></div>
              <div class="campo"><label for="r-dir">Dirección</label><input id="r-dir" name="dir" [(ngModel)]="rest.direccion"></div>
              <div class="campo"><label for="r-tel">Teléfono</label><input id="r-tel" name="tel" [(ngModel)]="rest.telefono"></div>
            </div>
            <p class="pista" style="margin-bottom:12px">El NIT, la dirección y el teléfono salen en el recibo impreso.</p>
            <button class="chico azul">Guardar</button>
          </form>
          <form class="panel" (ngSubmit)="guardarMesas()">
            <h3>Mesas</h3>
            <div class="fila-form">
              <div class="campo"><label for="r-mesas">Cantidad de mesas</label><input id="r-mesas" name="mesas" type="number" min="1" max="200" [(ngModel)]="cantidadMesas"></div>
              <div class="campo"><button class="chico azul">Guardar mesas</button></div>
            </div>
          </form>
        } @else { <div class="vacio"><b>Cargando…</b></div> }
      }

      @case ('empleados') {
        <div class="panel">
          <h3>Empleados <span class="apunte">Solo los administradores usan PIN</span></h3>
          @for (e of empleados(); track e.id) {
            <div class="fila-emp" [class.inactivo]="!e.activo">
              <input class="nombre" [value]="e.nombre" (change)="cambiarEmpleado(e, { nombre: $any($event.target).value })" aria-label="Nombre">
              <select (change)="cambiarRol(e, $any($event.target).value)" aria-label="Cargo">
                @for (r of roles; track r) { <option [value]="r" [selected]="r === e.rol">{{ nombreRol[r] }}</option> }
              </select>
              @if (e.rol === 'ADMIN') {
                <input style="width:100px;font-family:var(--mono)" maxlength="4" inputmode="numeric" placeholder="PIN nuevo"
                       (change)="cambiarPin(e, $any($event.target))" aria-label="PIN nuevo">
              }
              <label class="interruptor"><input type="checkbox" [checked]="e.activo" (change)="cambiarEmpleado(e, { activo: $any($event.target).checked })"> Activo</label>
            </div>
          }
          <form (ngSubmit)="crearEmpleado()" style="margin-top:16px">
            <div class="fila-form">
              <div class="campo"><label for="n-nombre">Nombre</label><input id="n-nombre" name="nombre" [(ngModel)]="nuevo.nombre"></div>
              <div class="campo"><label for="n-rol">Cargo</label>
                <select id="n-rol" name="rol" [(ngModel)]="nuevo.rol">@for (r of roles; track r) { <option [value]="r">{{ nombreRol[r] }}</option> }</select></div>
            </div>
            @if (nuevo.rol === 'ADMIN') {
              <div class="fila-form">
                <div class="campo"><label for="n-correo">Correo</label><input id="n-correo" name="correo" type="email" [(ngModel)]="nuevo.correo"></div>
                <div class="campo"><label for="n-clave">Clave</label><input id="n-clave" name="clave" type="password" [(ngModel)]="nuevo.clave"></div>
                <div class="campo"><label for="n-pin">PIN</label><input id="n-pin" name="pin" maxlength="4" inputmode="numeric" [(ngModel)]="nuevo.pin"></div>
              </div>
            }
            <button class="chico azul" [disabled]="!nuevo.nombre.trim()">Agregar empleado</button>
          </form>
        </div>
      }

      @case ('carta') {
        <div class="panel">
          <h3>La carta <span class="apunte">Precios en pesos, sin puntos</span></h3>
          @for (c of carta()?.categorias ?? []; track c.id) {
            <div class="cat-bloque">
              <div class="cat-nombre">
                <input [value]="c.nombre" (change)="cambiarCategoria(c, { nombre: $any($event.target).value })" aria-label="Nombre de la categoría">
                <label class="interruptor"><input type="checkbox" [checked]="c.activa" (change)="cambiarCategoria(c, { activa: $any($event.target).checked })"> Visible</label>
              </div>
              @for (p of c.productos; track p.id) {
                <div class="fila-menu" [class.producto-inactivo]="!p.activo">
                  <input [value]="p.nombre" (change)="cambiarProducto(p, { nombre: $any($event.target).value })" aria-label="Nombre del producto">
                  <input class="precio" [value]="p.precio" inputmode="numeric" (change)="cambiarProducto(p, { precio: numero($any($event.target).value) })" aria-label="Precio">
                  <label class="interruptor"><input type="checkbox" [checked]="p.activo" (change)="cambiarProducto(p, { activo: $any($event.target).checked })"> Disponible</label>
                </div>
              }
              <form class="fila-menu" (ngSubmit)="crearProducto(c, nombreNuevo, precioNuevo)">
                <input #nombreNuevo placeholder="Producto nuevo" aria-label="Producto nuevo">
                <input #precioNuevo class="precio" placeholder="Precio" inputmode="numeric" aria-label="Precio del producto nuevo">
                <button class="chico linea">Agregar</button>
              </form>
              <div class="chips">
                @for (n of c.notas; track n.id) { <span class="chip">{{ n.texto }}<button (click)="borrarNota(n.id)" [attr.aria-label]="'Quitar nota ' + n.texto">×</button></span> }
                <input style="width:170px;padding:4px 10px;font-size:13px" placeholder="+ nota rápida" (keydown.enter)="crearNota(c.id, $any($event.target))" aria-label="Nueva nota rápida">
              </div>
            </div>
          }
          <form class="fila-menu" (ngSubmit)="crearCategoria(catNueva)" style="border:0">
            <input #catNueva placeholder="Categoría nueva" aria-label="Categoría nueva">
            <button class="chico azul">Agregar categoría</button>
          </form>
          <div class="chips" style="margin-top:14px">
            <span style="font-size:13px;color:var(--humo)">Notas para toda la carta:</span>
            @for (n of carta()?.notasGenerales ?? []; track n.id) { <span class="chip">{{ n.texto }}<button (click)="borrarNota(n.id)" [attr.aria-label]="'Quitar nota ' + n.texto">×</button></span> }
            <input style="width:170px;padding:4px 10px;font-size:13px" placeholder="+ nota general" (keydown.enter)="crearNota(null, $any($event.target))" aria-label="Nueva nota general">
          </div>
        </div>
        <div class="panel">
          <h3>Cargar una carta completa</h3>
          <p class="sub-vista">Un archivo .json con categorías y productos. Lo que ya existe se actualiza; no se borra nada.</p>
          <input type="file" accept=".json,application/json" (change)="importar($any($event.target))" aria-label="Archivo de carta">
        </div>
      }

      @case ('equipos') {
        <div class="panel">
          <h3>Vincular un equipo nuevo</h3>
          <p class="sub-vista">En la tableta o el celular nuevo abra el sistema y escriba este código.</p>
          @if (codigo(); as c) {
            <div class="codigo-grande">{{ c.codigo }}</div>
            <p class="sub-vista" style="text-align:center">Vence en {{ c.minutos }} minutos y sirve para un solo equipo.</p>
          }
          <button class="chico azul" (click)="generarCodigo()">{{ codigo() ? 'Generar otro código' : 'Generar código' }}</button>
        </div>
        <div class="panel">
          <h3>Equipos vinculados</h3>
          <div class="desliza"><table class="tabla">
            <thead><tr><th>Equipo</th><th>Vinculado por</th><th>Último uso</th><th></th></tr></thead>
            <tbody>
              @for (q of equipos(); track q.id) {
                <tr [style.opacity]="q.activo ? 1 : .45">
                  <td>{{ q.nombre }}</td><td>{{ q.vinculadoPor }}</td><td>{{ q.ultimoUso ? (q.ultimoUso | hora) : '—' }}</td>
                  <td>@if (q.activo) { <button class="chico rojo" (click)="desvincular(q)">Desvincular</button> } @else { Desvinculado }</td>
                </tr>
              } @empty { <tr><td colspan="4" style="color:var(--humo)">Todavía no hay equipos vinculados.</td></tr> }
            </tbody>
          </table></div>
        </div>
      }
    }
  </div>`,
})
export class AjustesPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(AvisosService);
  private sesion = inject(SesionService);

  readonly secciones: { v: Seccion; t: string }[] = [
    { v: 'restaurante', t: 'Negocio y mesas' }, { v: 'empleados', t: 'Empleados' }, { v: 'carta', t: 'Carta' }, { v: 'equipos', t: 'Equipos' },
  ];
  readonly roles: Rol[] = ['MESERO', 'COCINA', 'CAJA', 'DOMICILIARIO', 'ADMIN'];
  readonly nombreRol = NOMBRE_ROL;
  readonly seccion = signal<Seccion>('restaurante');
  readonly restListo = signal(false);
  readonly empleados = signal<Empleado[]>([]);
  readonly carta = signal<Carta | null>(null);
  readonly equipos = signal<Equipo[]>([]);
  readonly codigo = signal<{ codigo: string; minutos: number } | null>(null);

  rest = { nombre: '', propinaPct: 10, colorMarca: '#FFC21A', nit: '', direccion: '', telefono: '' };
  cantidadMesas = 0;
  nuevo = { nombre: '', rol: 'MESERO' as Rol, correo: '', clave: '', pin: '' };

  ngOnInit() { this.ir('restaurante'); }

  async ir(s: Seccion) {
    this.seccion.set(s);
    try {
      if (s === 'restaurante') {
        this.restListo.set(false);
        const r = await this.api.get<any>('/api/admin/restaurante');
        this.rest = { nombre: r.nombre, propinaPct: Number(r.propinaPct), colorMarca: r.colorMarca, nit: r.nit ?? '', direccion: r.direccion ?? '', telefono: r.telefono ?? '' };
        this.cantidadMesas = Number(r.mesas);
        this.restListo.set(true);
      }
      if (s === 'empleados') this.empleados.set(await this.api.get<Empleado[]>('/api/admin/empleados'));
      if (s === 'carta') this.carta.set(await this.api.get<Carta>('/api/admin/carta'));
      if (s === 'equipos') this.equipos.set(await this.api.get<Equipo[]>('/api/admin/equipos'));
    } catch (e) { this.toast.error(mensaje(e)); }
  }

  numero(v: string) { return Number(String(v).replace(/[^0-9]/g, '')); }

  private async hacer(accion: () => Promise<unknown>, ok: string, recargar: Seccion) {
    try { await accion(); this.toast.mostrar(ok); }
    catch (e) { this.toast.error(mensaje(e)); }
    this.ir(recargar);
  }

  guardarRestaurante() {
    this.hacer(async () => {
      await this.api.patch('/api/admin/restaurante', this.rest);
      const r = this.sesion.restaurante();
      if (r) this.sesion.fijarRestaurante({ ...r, nombre: this.rest.nombre, color: this.rest.colorMarca });
    }, 'Datos del negocio guardados', 'restaurante');
  }
  guardarMesas() { this.hacer(() => this.api.put('/api/admin/mesas', { cantidad: this.cantidadMesas }), 'Mesas guardadas', 'restaurante'); }

  cambiarEmpleado(e: Empleado, cambio: Partial<Empleado>) {
    this.hacer(() => this.api.patch('/api/admin/empleados/' + e.id, cambio), 'Empleado actualizado', 'empleados');
  }
  cambiarRol(e: Empleado, rol: Rol) {
    if (rol === 'ADMIN' && !e.correo) {
      this.toast.error('Para que sea administrador, agréguelo de nuevo como administrador con correo, clave y PIN');
      this.ir('empleados');
      return;
    }
    this.cambiarEmpleado(e, { rol });
  }
  cambiarPin(e: Empleado, campo: HTMLInputElement) {
    if (!/^[0-9]{4}$/.test(campo.value)) { this.toast.error('El PIN son 4 números'); return; }
    const pin = campo.value;
    campo.value = '';
    this.hacer(() => this.api.patch('/api/admin/empleados/' + e.id, { pin }), 'PIN de ' + e.nombre + ' cambiado', 'empleados');
  }
  crearEmpleado() {
    const n = { ...this.nuevo, nombre: this.nuevo.nombre.trim() };
    const cuerpo = n.rol === 'ADMIN' ? n : { nombre: n.nombre, rol: n.rol };
    this.hacer(async () => {
      await this.api.post('/api/admin/empleados', cuerpo);
      this.nuevo = { nombre: '', rol: 'MESERO', correo: '', clave: '', pin: '' };
    }, n.nombre + ' agregado', 'empleados');
  }

  cambiarCategoria(c: Categoria, cambio: Partial<Categoria>) {
    this.hacer(() => this.api.patch('/api/admin/categorias/' + c.id, cambio), 'Categoría actualizada', 'carta');
  }
  cambiarProducto(p: Producto, cambio: Partial<Producto>) {
    this.hacer(() => this.api.patch('/api/admin/productos/' + p.id, cambio), 'Producto actualizado', 'carta');
  }
  crearProducto(c: Categoria, nombre: HTMLInputElement, precio: HTMLInputElement) {
    if (!nombre.value.trim() || !precio.value) { this.toast.error('Escriba el nombre y el precio'); return; }
    this.hacer(() => this.api.post('/api/admin/productos',
      { categoriaId: c.id, nombre: nombre.value.trim(), precio: this.numero(precio.value) }), 'Producto agregado', 'carta');
  }
  crearCategoria(campo: HTMLInputElement) {
    if (!campo.value.trim()) return;
    this.hacer(() => this.api.post('/api/admin/categorias', { nombre: campo.value.trim() }), 'Categoría agregada', 'carta');
  }
  crearNota(categoriaId: string | null, campo: HTMLInputElement) {
    if (!campo.value.trim()) return;
    this.hacer(() => this.api.post('/api/admin/notas', { categoriaId, texto: campo.value.trim() }), 'Nota agregada', 'carta');
  }
  borrarNota(id: string) { this.hacer(() => this.api.delete('/api/admin/notas/' + id), 'Nota quitada', 'carta'); }

  async importar(campo: HTMLInputElement) {
    const archivo = campo.files?.[0];
    if (!archivo) return;
    try {
      const r = await this.api.post<any>('/api/admin/carta/importar', JSON.parse(await archivo.text()));
      this.toast.mostrar(`Carta cargada: ${r.productosNuevos} nuevos, ${r.productosActualizados} actualizados`);
      this.ir('carta');
    } catch (e) { this.toast.error(e instanceof SyntaxError ? 'El archivo no es un JSON válido' : mensaje(e)); }
    campo.value = '';
  }

  async generarCodigo() {
    try { this.codigo.set(await this.api.post('/api/admin/equipos/codigo', {})); }
    catch (e) { this.toast.error(mensaje(e)); }
  }
  desvincular(q: Equipo) {
    if (!confirm(`¿Desvincular "${q.nombre}"? Dejará de funcionar hasta que lo vincule de nuevo.`)) return;
    this.hacer(() => this.api.post(`/api/admin/equipos/${q.id}/desvincular`), q.nombre + ' desvinculado', 'equipos');
  }
}
