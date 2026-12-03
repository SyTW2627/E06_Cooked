import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  CantidadDespensa,
  Disponibilidad,
  IngredienteDespensa,
  NuevoIngredienteDespensa,
  RecetaDespensa,
} from '../models/despensa';
import { lunesDe } from '../utils/planificador_fechas';

@Injectable({ providedIn: 'root' })
export class DespensaService {
  private http = inject(HttpClient);

  private cabeceras(): HttpHeaders {
    const token = localStorage.getItem('token');
    return token ? new HttpHeaders().set('Authorization', `Bearer ${token}`) : new HttpHeaders();
  }

  listar(): Observable<IngredienteDespensa[]> {
    return this.http
      .get<{ items: IngredienteDespensa[] }>('/api/despensa', { headers: this.cabeceras() })
      .pipe(map((respuesta) => respuesta.items));
  }

  anadir(datos: NuevoIngredienteDespensa): Observable<IngredienteDespensa> {
    return this.http
      .post<{ ingrediente: IngredienteDespensa }>('/api/despensa', datos, { headers: this.cabeceras() })
      .pipe(map((respuesta) => respuesta.ingrediente));
  }

  actualizar(ingredienteId: number, datos: CantidadDespensa): Observable<IngredienteDespensa> {
    return this.http
      .patch<{ ingrediente: IngredienteDespensa }>(`/api/despensa/${ingredienteId}`, datos, {
        headers: this.cabeceras(),
      })
      .pipe(map((respuesta) => respuesta.ingrediente));
  }

  quitar(ingredienteId: number): Observable<void> {
    return this.http.delete<void>(`/api/despensa/${ingredienteId}`, { headers: this.cabeceras() });
  }

  recetas(raciones: number): Observable<RecetaDespensa[]> {
    return this.http
      .get<{ items: RecetaDespensa[] }>('/api/despensa/recetas', {
        params: new HttpParams().set('raciones', raciones),
        headers: this.cabeceras(),
      })
      .pipe(map((respuesta) => respuesta.items));
  }

  disponibilidadReceta(recetaId: number, raciones: number): Observable<Disponibilidad> {
    return this.http
      .get<{ disponibilidad: Disponibilidad }>(`/api/despensa/recetas/${recetaId}`, {
        params: new HttpParams().set('raciones', raciones),
        headers: this.cabeceras(),
      })
      .pipe(map((respuesta) => respuesta.disponibilidad));
  }

  anadirFaltanALaCompra(recetaId: number, raciones: number): Observable<number> {
    return this.http
      .post<{ anadidos: number }>(
        `/api/despensa/recetas/${recetaId}/compra`,
        { fechaInicio: lunesDe(new Date()), raciones },
        { headers: this.cabeceras() }
      )
      .pipe(map((respuesta) => respuesta.anadidos));
  }
}
