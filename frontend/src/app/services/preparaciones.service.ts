import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  RespuestaPreparacion,
  ResumenPreparacion,
  RespuestaHistorialPreparaciones,
} from '../models/preparacion';

@Injectable({ providedIn: 'root' })
export class PreparacionesService {
  private http = inject(HttpClient);

  private opciones() {
    const token = localStorage.getItem('token');
    let headers = new HttpHeaders();

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return { headers };
  }

  iniciar(
    recetaId: number,
    raciones: number
  ): Observable<RespuestaPreparacion> {
    return this.http.post<RespuestaPreparacion>(
      '/api/preparaciones',
      {
        receta_id: recetaId,
        raciones,
      },
      this.opciones()
    );
  }

  obtener(id: number): Observable<RespuestaPreparacion> {
    return this.http.get<RespuestaPreparacion>(
      `/api/preparaciones/${id}`,
      this.opciones()
    );
  }

  cambiarRaciones(
    id: number,
    raciones: number
  ): Observable<RespuestaPreparacion> {
    return this.http.patch<RespuestaPreparacion>(
      `/api/preparaciones/${id}/raciones`,
      { raciones },
      this.opciones()
    );
  }

  buscarPendiente(
    recetaId: number
  ): Observable<{ preparacion: { id: number } | null }> {
    return this.http.get<{
      preparacion: { id: number } | null;
    }>(
      `/api/preparaciones/pendiente/${recetaId}`,
      this.opciones()
    );
  }

  completarPaso(
    preparacionId: number,
    numeroPaso: number
  ): Observable<RespuestaPreparacion> {
    return this.http.patch<RespuestaPreparacion>(
      `/api/preparaciones/${preparacionId}/pasos/${numeroPaso}/completar`,
      {},
      this.opciones()
    );
  }

  // Obtiene la imagen de un paso de una preparación pendiente, si existe.

  obtenerImagenPaso(
    preparacionId: number,
    pasoId: number
  ): Observable<Blob> {
    return this.http.get(
      `/api/preparaciones/${preparacionId}/pasos/${pasoId}/imagen`,
      {
        ...this.opciones(),
        responseType: 'blob',
      }
    );
  }

  listarPendientes(): Observable<{
    preparaciones: ResumenPreparacion[];
  }> {
    return this.http.get<{
      preparaciones: ResumenPreparacion[];
    }>(
      '/api/preparaciones/pendientes',
      this.opciones()
    );
  }
  // Pausa una preparación.
  pausar(id: number): Observable<RespuestaPreparacion> {
    return this.http.patch<RespuestaPreparacion>(
      `/api/preparaciones/${id}/pausar`,
      {},
      this.opciones()
    );
  }
  // Reanuda una preparación.
  reanudar(id: number): Observable<RespuestaPreparacion> {
    return this.http.patch<RespuestaPreparacion>(
      `/api/preparaciones/${id}/reanudar`,
      {},
      this.opciones()
    );
  }

  // Finaliza una preparación.
  finalizar(id: number): Observable<RespuestaPreparacion> {
    return this.http.patch<RespuestaPreparacion>(
      `/api/preparaciones/${id}/finalizar`,
      {},
      this.opciones()
    );
  }

  abandonar(id: number): Observable<RespuestaPreparacion> {
    return this.http.patch<RespuestaPreparacion>(
      `/api/preparaciones/${id}/abandonar`,
      {},
      this.opciones()
    );
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(
      `/api/preparaciones/${id}`,
      this.opciones()
    );
  }

  listarHistorial(
    pagina = 1
  ): Observable<RespuestaHistorialPreparaciones> {
    return this.http.get<RespuestaHistorialPreparaciones>(
      '/api/preparaciones/historial',
      {
        ...this.opciones(),
        params: { pagina },
      }
    );
  }

}