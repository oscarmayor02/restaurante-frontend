import { Component, effect, input, output, signal, untracked } from '@angular/core';

/** Teclado de 4 dígitos. Emite el PIN completo; si el padre pone un error, se limpia y tiembla. */
@Component({
  selector: 'app-teclado-pin',
  host: { '(document:keydown)': 'fisico($event)' },
  template: `
    <div class="puntos" [class.mal]="temblar()">
      @for (i of [0, 1, 2, 3]; track i) { <i [class.lleno]="i < pin().length"></i> }
    </div>
    <p class="error-pin" aria-live="polite">{{ error() }}</p>
    <div class="teclado">
      @for (n of teclas; track n) { <button type="button" (click)="tecla(n)">{{ n }}</button> }
      <button type="button" class="suave" (click)="pin.set('')">Borrar todo</button>
      <button type="button" (click)="tecla('0')">0</button>
      <button type="button" class="suave" (click)="atras()" aria-label="Borrar un número">⌫</button>
    </div>`,
})
export class TecladoPin {
  readonly error = input('');
  readonly completo = output<string>();
  readonly pin = signal('');
  readonly temblar = signal(false);
  readonly teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  constructor() {
    effect(() => {
      if (!this.error()) return;
      untracked(() => {
        this.pin.set('');
        this.temblar.set(true);
        setTimeout(() => this.temblar.set(false), 400);
      });
    });
  }

  tecla(n: string) {
    if (this.pin().length >= 4) return;
    this.pin.update(p => p + n);
    if (this.pin().length === 4) this.completo.emit(this.pin());
  }

  atras() { this.pin.update(p => p.slice(0, -1)); }

  fisico(e: KeyboardEvent) {
    const t = e.target as HTMLElement | null;
    if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
    if (/^[0-9]$/.test(e.key)) this.tecla(e.key);
    else if (e.key === 'Backspace') this.atras();
  }
}
