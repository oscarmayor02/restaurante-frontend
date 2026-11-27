import { DestroyRef, inject } from '@angular/core';
import { TiempoRealService } from './tiempo-real';

/**
 * Llama a `recargar` cuando llega algo por esos canales o cuando vuelve la conexión.
 * Junta avisos seguidos en una sola recarga y se limpia sola al salir de la pantalla.
 *
 * Red de seguridad: si la conexión en vivo está caída, la pantalla se refresca sola
 * cada 15 segundos; y cuando el celular vuelve de estar bloqueado, se refresca de una vez.
 */
export function escucharCanales(canales: string[], recargar: () => void) {
  const tr = inject(TiempoRealService);
  let pendiente: ReturnType<typeof setTimeout> | undefined;
  const programar = () => {
    clearTimeout(pendiente);
    pendiente = setTimeout(recargar, 150);
  };
  const bajas = canales.map((c) => tr.escuchar(c, programar));
  bajas.push(tr.siReconecta(programar));

  const respaldo = setInterval(() => {
    if (!tr.conectado() && document.visibilityState === 'visible') recargar();
  }, 15000);
  const alVolver = () => {
    if (document.visibilityState === 'visible') programar();
  };
  document.addEventListener('visibilitychange', alVolver);

  inject(DestroyRef).onDestroy(() => {
    clearTimeout(pendiente);
    clearInterval(respaldo);
    document.removeEventListener('visibilitychange', alVolver);
    bajas.forEach((b) => b());
  });
}
