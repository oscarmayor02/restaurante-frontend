import { DestroyRef, inject } from '@angular/core';
import { TiempoRealService } from './tiempo-real';

/**
 * Llama a `recargar` cuando llega algo por esos canales o cuando vuelve la conexión.
 * Junta avisos seguidos en una sola recarga y se limpia sola al salir de la pantalla.
 */
export function escucharCanales(canales: string[], recargar: () => void) {
  const tr = inject(TiempoRealService);
  let pendiente: ReturnType<typeof setTimeout> | undefined;
  const programar = () => { clearTimeout(pendiente); pendiente = setTimeout(recargar, 150); };
  const bajas = canales.map(c => tr.escuchar(c, programar));
  bajas.push(tr.siReconecta(programar));
  inject(DestroyRef).onDestroy(() => { clearTimeout(pendiente); bajas.forEach(b => b()); });
}
