import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

/** Error con el mensaje en español que devuelve el backend. */
export class ErrorApi extends Error {
  constructor(public estado: number, mensaje: string) { super(mensaje); }
}

export function mensaje(e: unknown): string {
  return e instanceof Error ? e.message : 'Ocurrió un error inesperado';
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  get<T>(ruta: string, params?: Record<string, string | number>) {
    return this.pedir(this.http.get<T>(environment.apiUrl + ruta, { params }));
  }
  post<T>(ruta: string, cuerpo: unknown = {}, cabeceras?: Record<string, string>) {
    return this.pedir(this.http.post<T>(environment.apiUrl + ruta, cuerpo, { headers: new HttpHeaders(cabeceras ?? {}) }));
  }
  patch<T>(ruta: string, cuerpo: unknown) { return this.pedir(this.http.patch<T>(environment.apiUrl + ruta, cuerpo)); }
  put<T>(ruta: string, cuerpo: unknown) { return this.pedir(this.http.put<T>(environment.apiUrl + ruta, cuerpo)); }
  delete<T>(ruta: string) { return this.pedir(this.http.delete<T>(environment.apiUrl + ruta)); }

  /** Descarga un archivo (por ejemplo el Excel de ventas) y lo guarda en el equipo. */
  async descargar(ruta: string, params?: Record<string, string | number>, nombrePorDefecto = 'archivo') {
    let resp;
    try {
      resp = await firstValueFrom(this.http.get(environment.apiUrl + ruta, { params, responseType: 'blob', observe: 'response' }));
    } catch (e) {
      if (e instanceof HttpErrorResponse) {
        if (e.status === 0) throw new ErrorApi(0, 'Sin conexión con el servidor. Revise el internet.');
        let msg = 'No se pudo descargar el archivo';
        try { msg = JSON.parse(await (e.error as Blob).text()).error ?? msg; } catch { /* no era JSON */ }
        throw new ErrorApi(e.status, msg);
      }
      throw e;
    }
    const disp = resp.headers.get('Content-Disposition') ?? '';
    const m = /filename\*=UTF-8''([^;]+)/i.exec(disp) ?? /filename="?([^";]+)"?/i.exec(disp);
    const nombre = m ? decodeURIComponent(m[1]) : nombrePorDefecto;
    const url = URL.createObjectURL(resp.body!);
    const a = document.createElement('a');
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  private async pedir<T>(obs: Observable<T>): Promise<T> {
    try {
      return await firstValueFrom(obs);
    } catch (e) {
      if (e instanceof HttpErrorResponse) {
        if (e.status === 0) throw new ErrorApi(0, 'Sin conexión con el servidor. Revise el internet.');
        throw new ErrorApi(e.status, e.error?.error ?? 'Ocurrió un error inesperado');
      }
      throw e;
    }
  }
}
