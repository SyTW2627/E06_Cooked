import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { RespuestaTemporizador } from '../models/temporizador';

@Injectable({ providedIn: 'root' })
export class TemporizadoresService {
  private http = inject(HttpClient);

  private opciones() {
    const token = localStorage.getItem('token');
    let headers = new HttpHeaders();

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return { headers };
  }

  obtener(preparacionId: number, pasoId: number) {
    return this.http.get<RespuestaTemporizador>(
      this.url(preparacionId, pasoId),
      this.opciones()
    );
  }

  iniciar(preparacionId: number, pasoId: number) {
    return this.http.patch<RespuestaTemporizador>(
      `${this.url(preparacionId, pasoId)}/iniciar`,
      {},
      this.opciones()
    );
  }

  pausar(preparacionId: number, pasoId: number) {
    return this.http.patch<RespuestaTemporizador>(
      `${this.url(preparacionId, pasoId)}/pausar`,
      {},
      this.opciones()
    );
  }

  ampliar(preparacionId: number, pasoId: number, minutos: number) {
    return this.http.patch<RespuestaTemporizador>(
      `${this.url(preparacionId, pasoId)}/ampliar`,
      { minutos },
      this.opciones()
    );
  }

  private url(preparacionId: number, pasoId: number): string {
    return `/api/preparaciones/${preparacionId}/pasos/${pasoId}/temporizador`;
  }
}