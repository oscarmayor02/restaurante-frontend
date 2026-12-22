import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, mensaje } from '../core/api';
import { AvisosService } from '../core/avisos';
import { HoraPipe } from '../core/formato';
import { SesionService } from '../core/sesion';
import { Carta, Categoria, Empleado, Equipo, Estacion, ModoEstacion, NOMBRE_ROL, Producto, Rol, TrabajoImpresion } from '../core/tipos';

type Seccion = 'restaurante' | 'empleados' | 'carta' | 'impresion' | 'equipos';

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
          <div class="panel">
            <h3>Logo del recibo</h3>
            <div class="logo-ajuste">
              <div class="logo-muestra">
                @if (logo()) { <img [src]="logo()" [class.bn]="!logoColor()" alt="Logo del restaurante" title="Así sale en el recibo"> } @else { <span>Sin logo</span> }
              </div>
              <div>
                <p class="pista" style="margin:0 0 10px">Sale arriba del recibo al cobrar. Las impresoras térmicas (las de tirilla)
                  solo imprimen en negro: funciona mejor un logo simple, oscuro sobre fondo blanco.</p>
                <label class="chico azul subir">Subir imagen
                  <input type="file" accept="image/png,image/jpeg,image/webp" (change)="subirLogo($any($event.target))"></label>
                @if (logo()) { <button type="button" class="chico rojo" style="margin-left:8px" (click)="quitarLogo()">Quitar logo</button> }
                @if (logo()) {
                  <label class="logo-color"><input type="checkbox" [checked]="logoColor()" (change)="cambiarLogoColor($any($event.target).checked)">
                    Imprimir el logo a color <span class="pista">(solo para impresoras de tinta o láser, o para guardar el recibo en PDF)</span></label>
                }
              </div>
            </div>
          </div>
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
                @if (estaciones().length > 1) {
                  <select class="estacion-cat" (change)="cambiarCategoria(c, { estacionId: $any($event.target).value })" aria-label="Estación que la prepara">
                    @for (e of estacionesActivas(); track e.id) { <option [value]="e.id" [selected]="e.id === c.estacionId">{{ e.nombre }}</option> }
                  </select>
                }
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

      @case ('impresion') {
        <div class="panel">
          <h3>Dónde se preparan los pedidos</h3>
          <p class="sub-vista">Cada estación recibe solo lo suyo. En <b>Carta</b> se elige qué categorías van a cada una
            (por ejemplo, Bebidas y Cócteles a la estación Bebidas).</p>
          @for (e of estaciones(); track e.id) {
            <form class="estacion" [class.inactiva]="!e.activa" (ngSubmit)="guardarEstacion(e)">
              <div class="fila-form">
                <div class="campo"><label [for]="'en-' + e.id">Nombre</label>
                  <input [id]="'en-' + e.id" [name]="'n' + e.id" [(ngModel)]="e.nombre"></div>
                <div class="campo"><label [for]="'em-' + e.id">Cómo recibe las comandas</label>
                  <select [id]="'em-' + e.id" [name]="'m' + e.id" [(ngModel)]="e.modo">
                    @for (m of modos; track m.v) { <option [value]="m.v">{{ m.t }}</option> }
                  </select></div>
              </div>
              @if (e.modo !== 'PANTALLA') {
                <div class="fila-form">
                  <div class="campo" style="flex:2"><label [for]="'ei-' + e.id">Impresora</label>
                    <input [id]="'ei-' + e.id" [name]="'i' + e.id" [(ngModel)]="e.impresora" placeholder="tcp://192.168.1.50:9100"
                           style="font-family:var(--mono)"></div>
                  <div class="campo"><label [for]="'ea-' + e.id">Papel</label>
                    <select [id]="'ea-' + e.id" [name]="'a' + e.id" [(ngModel)]="e.anchoPapel">
                      <option [ngValue]="80">80 mm</option><option [ngValue]="58">58 mm</option></select></div>
                  <div class="campo"><label [for]="'ec-' + e.id">Copias</label>
                    <select [id]="'ec-' + e.id" [name]="'c' + e.id" [(ngModel)]="e.copias">
                      <option [ngValue]="1">1</option><option [ngValue]="2">2</option><option [ngValue]="3">3</option></select></div>
                </div>
              }
              <div class="estacion-pie">
                <span class="pista">{{ e.categorias }} {{ e.categorias === 1 ? 'categoría' : 'categorías' }}</span>
                <label class="interruptor"><input type="checkbox" [name]="'act' + e.id" [(ngModel)]="e.activa"> Activa</label>
                @if (e.modo !== 'PANTALLA') {
                  <button type="button" class="chico linea" (click)="probarEstacion(e)">Imprimir prueba</button>
                }
                <button class="chico azul">Guardar</button>
              </div>
            </form>
          }
          <form class="fila-menu" (ngSubmit)="crearEstacion(estNueva)" style="border:0;margin-top:6px">
            <input #estNueva placeholder="Estación nueva (por ejemplo Bebidas)" aria-label="Estación nueva">
            <button class="chico azul">Agregar estación</button>
          </form>
        </div>

        <div class="panel">
          <h3>Agente de impresión</h3>
          @if (agentes().length) {
            @for (a of agentes(); track a.id) {
              <p class="agente-estado" [class.vivo]="agenteVivo(a)">
                <i></i><b>{{ a.nombre }}</b>
                {{ agenteVivo(a) ? 'conectado' : (a.ultimoUso ? 'sin conexión desde las ' + (a.ultimoUso | hora) : 'nunca se ha conectado') }}
              </p>
            }
          } @else {
            <p class="sub-vista">Todavía no hay agente. Para imprimir comandas, instale el programa
              <b>agente-impresion.exe</b> en el PC de caja y vincúlelo con un código de la pestaña Equipos.</p>
          }
          <p class="pista">Es el programa del PC de caja que manda las comandas a las impresoras. Ese PC debe estar prendido
            y conectado a la misma red de las impresoras.</p>
        </div>

        <div class="panel">
          <h3>Últimas impresiones <button type="button" class="chico linea" style="margin-left:auto" (click)="ir('impresion')">Actualizar</button></h3>
          <div class="desliza"><table class="tabla">
            <thead><tr><th>Hora</th><th>Estación</th><th>Qué</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              @for (t of trabajos(); track t.id) {
                <tr>
                  <td>{{ t.creadoEn | hora }}</td><td>{{ t.estacion }}</td><td>{{ t.titulo }}</td>
                  <td><span class="estado-imp" [attr.data-estado]="t.estado">{{ estadoTrabajo[t.estado] ?? t.estado }}</span>
                    @if (t.error) { <br><span class="pista" style="color:var(--rojo)">{{ t.error }}</span> }</td>
                  <td>@if (t.estado === 'ERROR' || t.estado === 'PENDIENTE' || t.estado === 'ENVIANDO') {
                    <button class="chico linea" (click)="reintentar(t)">Reintentar</button> }</td>
                </tr>
              } @empty { <tr><td colspan="5" style="color:var(--humo)">Todavía no se ha impreso nada.</td></tr> }
            </tbody>
          </table></div>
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
                  <td>{{ q.nombre }}@if (q.esAgente) { <span class="estado-imp" style="margin-left:6px">impresión</span> }</td><td>{{ q.vinculadoPor }}</td><td>{{ q.ultimoUso ? (q.ultimoUso | hora) : '—' }}</td>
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
    { v: 'restaurante', t: 'Negocio y mesas' }, { v: 'empleados', t: 'Empleados' }, { v: 'carta', t: 'Carta' },
    { v: 'impresion', t: 'Cocina e impresoras' }, { v: 'equipos', t: 'Equipos' },
  ];
  readonly roles: Rol[] = ['MESERO', 'COCINA', 'CAJA', 'DOMICILIARIO', 'ADMIN'];
  readonly nombreRol = NOMBRE_ROL;
  readonly seccion = signal<Seccion>('restaurante');
  readonly restListo = signal(false);
  readonly empleados = signal<Empleado[]>([]);
  readonly carta = signal<Carta | null>(null);
  readonly equipos = signal<Equipo[]>([]);
  readonly codigo = signal<{ codigo: string; minutos: number } | null>(null);
  readonly logo = signal<string | null>(null);
  readonly logoColor = signal(false);
  readonly estaciones = signal<Estacion[]>([]);
  readonly trabajos = signal<TrabajoImpresion[]>([]);
  readonly agentes = signal<Equipo[]>([]);
  readonly modos: { v: ModoEstacion; t: string }[] = [
    { v: 'PANTALLA', t: 'En pantalla' }, { v: 'IMPRESORA', t: 'Solo impresa' }, { v: 'AMBOS', t: 'Pantalla e impresa' },
  ];
  readonly estadoTrabajo: Partial<Record<string, string>> = {
    PENDIENTE: 'En cola', ENVIANDO: 'Enviando', IMPRESO: 'Impreso', ERROR: 'No salió', DESCARTADO: 'Resuelto a mano',
  };
  estacionesActivas() { return this.estaciones().filter((e) => e.activa); }
  agenteVivo(a: Equipo) { return !!a.ultimoUso && Date.now() - new Date(a.ultimoUso).getTime() < 30_000; }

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
        this.logo.set(r.logo ?? null);
        this.logoColor.set(!!r.logoColor);
        this.restListo.set(true);
      }
      if (s === 'empleados') this.empleados.set(await this.api.get<Empleado[]>('/api/admin/empleados'));
      if (s === 'carta') {
        this.estaciones.set(await this.api.get<Estacion[]>('/api/admin/estaciones'));
        this.carta.set(await this.api.get<Carta>('/api/admin/carta'));
      }
      if (s === 'impresion') {
        const [est, trab, eqs] = await Promise.all([
          this.api.get<Estacion[]>('/api/admin/estaciones'),
          this.api.get<TrabajoImpresion[]>('/api/admin/impresiones'),
          this.api.get<Equipo[]>('/api/admin/equipos'),
        ]);
        this.estaciones.set(est.map((e) => ({ ...e, impresora: e.impresora ?? '' })));
        this.trabajos.set(trab);
        this.agentes.set(eqs.filter((q) => q.esAgente && q.activo));
      }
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

  // ---------------------------------------------------------- logo
  /** Reduce la imagen a 384 px de ancho (lo que alcanza a imprimir la térmica) antes de guardarla. */
  async subirLogo(campo: HTMLInputElement) {
    const archivo = campo.files?.[0];
    campo.value = '';
    if (!archivo) return;
    try {
      const datos = await reducirImagen(archivo, 384);
      await this.api.patch('/api/admin/restaurante', { logo: datos });
      this.logo.set(datos);
      this.toast.mostrar('Logo guardado. Sale en el próximo recibo.');
    } catch (e) { this.toast.error(mensaje(e)); }
  }
  async cambiarLogoColor(color: boolean) {
    try {
      await this.api.patch('/api/admin/restaurante', { logoColor: color });
      this.logoColor.set(color);
      this.toast.mostrar(color ? 'El logo saldrá a color' : 'El logo saldrá en blanco y negro');
    } catch (e) { this.toast.error(mensaje(e)); }
  }
  async quitarLogo() {
    try {
      await this.api.patch('/api/admin/restaurante', { logo: '' });
      this.logo.set(null);
      this.toast.mostrar('Logo quitado');
    } catch (e) { this.toast.error(mensaje(e)); }
  }

  // ---------------------------------------------------------- estaciones
  guardarEstacion(e: Estacion) {
    this.hacer(() => this.api.patch('/api/admin/estaciones/' + e.id, {
      nombre: e.nombre.trim(), modo: e.modo, impresora: (e.impresora ?? '').trim(),
      anchoPapel: Number(e.anchoPapel), copias: Number(e.copias), activa: e.activa,
    }), e.nombre + ' guardada', 'impresion');
  }
  crearEstacion(campo: HTMLInputElement) {
    const nombre = campo.value.trim();
    if (!nombre) return;
    campo.value = '';
    this.hacer(() => this.api.post('/api/admin/estaciones', { nombre }), nombre + ' agregada. Ahora elija en Carta qué categorías van a ella.', 'impresion');
  }
  probarEstacion(e: Estacion) {
    this.hacer(() => this.api.post(`/api/admin/estaciones/${e.id}/prueba`),
      'Hoja de prueba enviada a ' + e.nombre + '. Si no sale en unos segundos, revise la tabla de abajo.', 'impresion');
  }
  reintentar(t: TrabajoImpresion) {
    this.hacer(() => this.api.post(`/api/impresiones/${t.id}/reintentar`), 'Se volvió a enviar', 'impresion');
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

/** Redimensiona una imagen en el navegador y la devuelve como PNG en data URL. */
function reducirImagen(archivo: File, anchoMax: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(archivo);
    img.onload = () => {
      const escala = Math.min(1, anchoMax / img.width);
      const lienzo = document.createElement('canvas');
      lienzo.width = Math.round(img.width * escala);
      lienzo.height = Math.round(img.height * escala);
      const ctx = lienzo.getContext('2d')!;
      ctx.fillStyle = '#fff';               // fondo blanco: la térmica no imprime transparencias
      ctx.fillRect(0, 0, lienzo.width, lienzo.height);
      ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
      URL.revokeObjectURL(url);
      const datos = lienzo.toDataURL('image/png');
      if (datos.length > 390_000) reject(new Error('La imagen sigue siendo muy pesada. Pruebe con un logo más simple.'));
      else resolve(datos);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen')); };
    img.src = url;
  });
}
