import { Pipe, PipeTransform } from '@angular/core';

const PESOS = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

/** $29.900 */
export function plata(n: number | null | undefined): string {
  return PESOS.format(Number(n ?? 0)).replace(/\s/g, '');
}
export function minutosDesde(fecha: string | undefined, ahora = Date.now()): number {
  return fecha ? Math.max(0, Math.floor((ahora - new Date(fecha).getTime()) / 60000)) : 0;
}
export function hora(fecha: string | undefined): string {
  return fecha ? new Date(fecha).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) : '';
}
export function cronometro(fecha: string, ahora: number): string {
  const s = Math.max(0, Math.floor((ahora - new Date(fecha).getTime()) / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

@Pipe({ name: 'plata' })
export class PlataPipe implements PipeTransform { transform(n: number | null | undefined) { return plata(n); } }

@Pipe({ name: 'hora' })
export class HoraPipe implements PipeTransform { transform(f: string | undefined) { return hora(f); } }
