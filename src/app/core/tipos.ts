export type Rol = 'ADMIN' | 'MESERO' | 'COCINA' | 'CAJA' | 'DOMICILIARIO';

export const NOMBRE_ROL: Record<Rol, string> = {
  ADMIN: 'Administrador', MESERO: 'Mesero', COCINA: 'Cocina', CAJA: 'Caja', DOMICILIARIO: 'Domiciliario',
};

/** Contenido del token del empleado. */
export interface Usuario { sub: string; rid: string; rol: Rol; nombre: string; eq?: string; cambiarClave?: boolean; exp: number; }
export interface RestauranteInfo { id: string; nombre: string; color: string; propinaPct?: number; }

export interface Producto { id: string; categoriaId: string; nombre: string; descripcion?: string; precio: number; orden: number; activo: boolean; }
export interface Nota { id: string; categoriaId: string | null; texto: string; }
export interface Categoria { id: string; nombre: string; orden: number; activa: boolean; estacionId?: string; productos: Producto[]; notas: Nota[]; }

/** Lugar que prepara: cocina, bebidas, barra. Recibe sus comandas en pantalla, en papel o en ambos. */
export type ModoEstacion = 'PANTALLA' | 'IMPRESORA' | 'AMBOS';
export interface Estacion {
  id: string; nombre: string; modo: ModoEstacion; impresora?: string; anchoPapel: number; copias: number;
  orden: number; activa: boolean; categorias: number;
}
/** Una comanda en papel que no salió (error o demora). */
export interface ProblemaImpresion {
  id: string; tipo: string; titulo: string; estado: string; error?: string; intentos: number; creadoEn: string; estacion: string;
}
export interface TrabajoImpresion extends ProblemaImpresion { terminadoEn?: string; }
export interface Carta { categorias: Categoria[]; notasGenerales: Nota[]; }

export type EstadoMesa = 'LIBRE' | 'EN_COCINA' | 'LISTA' | 'SERVIDA';
export interface Mesa { numero: number; pedidoId?: string; abiertoEn?: string; meseroId?: string; mesero?: string; estado: EstadoMesa; total: number; }

export interface ItemPedido {
  id: string; pedidoId: string; comandaId: string; estadoComanda: string;
  nombre: string; precio: number; cantidad: number; nota?: string; anulado: boolean; valor: number;
}
export interface ItemNuevo { productoId: string; cantidad: number; nota?: string; }
export interface AvisoMesa { comandaId: string; mesa: number; listaEn: string; meseroId: string; mesero: string; }

export interface Comanda {
  id: string; enviadaEn: string; tipo: 'MESA' | 'DOMICILIO'; pedidoId: string;
  mesa?: number; mesero?: string; cliente?: string; estacion?: string;
  items: { comandaId: string; nombre: string; cantidad: number; nota?: string }[];
}

export interface Domicilio {
  id: string; cliente: string; telefono?: string; direccion: string; pagoPrevisto?: string;
  estado: string; estadoEnvio: 'EN_COCINA' | 'EN_CAMINO' | 'ENTREGADO'; abiertoEn: string;
  domiciliario?: string; enCocina: boolean; total: number; items: ItemPedido[];
}

export interface Cuenta {
  id: string; tipo: 'MESA' | 'DOMICILIO'; mesa?: number; mesero?: string; abiertoEn: string;
  cliente?: string; pagoPrevisto?: string; estadoEnvio?: string;
  items: ItemPedido[]; subtotal: number; propinaSugerida: number;
}

export interface Recibo {
  numero: number; metodo: string; subtotal: number; propina: number; total: number;
  recibido?: number; cambio?: number; cobradoEn: string; cajero: string;
  tipo: string; mesa?: number; mesero?: string; cliente?: string; direccion?: string;
  restaurante: string; nit?: string; direccionRestaurante?: string; telefono?: string; logo?: string; logoColor?: boolean;
  items: { nombre: string; precio: number; cantidad: number; valor: number }[];
  nota: string;
}

export interface VentaFila {
  numero: number; cobradoEn: string; tipo: 'MESA' | 'DOMICILIO'; mesa?: number; cliente?: string;
  mesero?: string; cajero: string; metodo: string; subtotal: number; propina: number; total: number;
  productos: number; anulados: number;
}
export interface Ventas {
  desde: string; hasta: string; cuentas: number; vendido: number; propinas: number; recaudado: number;
  recortado: boolean; ventas: VentaFila[];
}
export interface VentaDetalle extends Recibo {
  anulaciones: { fecha: string; producto: string; cantidad: number; valor: number; motivo: string; pidio: string; autorizo: string }[];
  rondas: { ronda: number; enviadaEn: string; enviadaPor?: string; estaciones?: string }[];
  reimpresiones: number;
}
export interface Movimiento { fecha: string; quien: string; rol?: string; accion: string; tipo: string; texto: string; }

export interface Resumen {
  periodo: string; desde: string; hasta: string;
  ventas: number; propinas: number; recaudado: number; pedidos: number; ticketPromedio: number;
  porTipo: { tipo: string; pedidos: number; ventas: number }[];
  porMetodo: { metodo: string; pagos: number; valor: number }[];
  porCategoria: { categoria: string; valor: number }[];
  porMesero: { mesero: string; pedidos: number; ventas: number; propinas: number }[];
  masVendidos: { nombre: string; cantidad: number; valor: number }[];
  porHora: { hora: number; pedidos: number; ventas: number }[];
  anulaciones: { fecha: string; producto: string; cantidad: number; valor: number; motivo: string; mesa?: number; cliente?: string; pidio: string; autorizo: string }[];
  ahora: { mesasOcupadas: number; mesasTotal: number; domiciliosAbiertos: number };
}

export interface Empleado { id: string; nombre: string; rol: Rol; correo?: string; activo: boolean; }
export interface Equipo { id: string; nombre: string; activo: boolean; vinculadoEn: string; ultimoUso?: string; vinculadoPor: string; esAgente?: boolean; }
