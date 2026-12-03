import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { FiltrosRecomendaciones, Recomendacion } from '../models/recomendacion';

@Injectable({ providedIn: 'root' })
export class RecomendacionesService {
  private http = inject(HttpClient);

  obtener(filtros: FiltrosRecomendaciones = {}): Observable<Recomendacion[]> {
    const token = localStorage.getItem('token');
    let headers = new HttpHeaders();

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    // Solo se envían los parámetros con valor: el backend rechaza cualquier otro.
    let params = new HttpParams();
    if (filtros.limite !== undefined) params = params.set('limite', filtros.limite);
    if (filtros.tiempoMax !== undefined) params = params.set('tiempo_max', filtros.tiempoMax);
    if (filtros.kcalMax !== undefined) params = params.set('kcal_max', filtros.kcalMax);
    if (filtros.categoria !== undefined) params = params.set('categoria', filtros.categoria);
    if (filtros.proteinasMin !== undefined) params = params.set('proteinas_min', filtros.proteinasMin);
    if (filtros.hidratosMax !== undefined) params = params.set('hidratos_max', filtros.hidratosMax);
    if (filtros.grasasMax !== undefined) params = params.set('grasas_max', filtros.grasasMax);

    return this.http
      .get<{ recomendaciones: Recomendacion[] }>('/api/usuario/me/recomendaciones', {
        params,
        headers,
      })
      .pipe(map((respuesta) => respuesta.recomendaciones));
  }
}