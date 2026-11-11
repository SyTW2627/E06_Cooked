import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  EstadoReceta,
  GuardarRecetaRespuesta,
  RecetasGuardadasRespuesta,
} from '../models/receta-guardada';

@Injectable({
  providedIn: 'root',
})
export class RecetasGuardadasService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/recetas-guardadas';

  listar(estado?: EstadoReceta): Observable<RecetasGuardadasRespuesta> {
    let params = new HttpParams();

    if (estado !== undefined) {
      params = params.set('estado', estado);
    }

    return this.http.get<RecetasGuardadasRespuesta>(this.apiUrl, {
      headers: this.obtenerCabeceras(),
      params,
    });
  }

  guardar(recetaId: number): Observable<GuardarRecetaRespuesta> {
    return this.http.post<GuardarRecetaRespuesta>(
      `${this.apiUrl}/${recetaId}`,
      {},
      { headers: this.obtenerCabeceras() }
    );
  }

  cambiarEstado(
    recetaId: number,
    estado: EstadoReceta
  ): Observable<GuardarRecetaRespuesta> {
    return this.http.patch<GuardarRecetaRespuesta>(
      `${this.apiUrl}/${recetaId}`,
      { estado },
      { headers: this.obtenerCabeceras() }
    );
  }

  quitar(recetaId: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${recetaId}`,
      { headers: this.obtenerCabeceras() }
    );
  }

  private obtenerCabeceras(): HttpHeaders {
    const token = localStorage.getItem('token');
    let headers = new HttpHeaders();

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }
}