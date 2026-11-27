import { Injectable, signal } from '@angular/core';
import { Recibo, Resumen } from './tipos';

export type Impresion =
  | { tipo: 'recibo'; recibo: Recibo }
  | { tipo: 'cierre'; resumen: Resumen; restaurante: string };

/**
 * Pone el documento en la zona de impresión (tirilla de 80 mm) y abre la impresora.
 * En el PC de caja, con Chrome abierto con --kiosk-printing, sale directo sin preguntar.
 */
@Injectable({ providedIn: 'root' })
export class ImpresionService {
  readonly documento = signal<Impresion | null>(null);

  imprimir(doc: Impresion) {
    this.documento.set(doc);
    setTimeout(() => window.print(), 150);  // tiempo para que se dibuje antes de imprimir
  }
}
