import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AvisosService } from './core/avisos';
import { Impresion } from './compartido/impresion';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Impresion],
  template: `
    <router-outlet />
    <div class="aviso" [class.visible]="avisos.actual()" [class.error]="avisos.actual()?.error" role="status" aria-live="polite">
      @if (avisos.actual(); as a) {
        <span>{{ a.texto }}</span>
        @if (a.accion) { <button (click)="a.accion.hacer(); avisos.actual.set(null)">{{ a.accion.texto }}</button> }
      }
    </div>
    <app-impresion />`,
})
export class App {
  readonly avisos = inject(AvisosService);
}
