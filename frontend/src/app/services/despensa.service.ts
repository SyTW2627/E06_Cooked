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

  // SCRUM-55: recetas que aprovechan mi despensa ("¿Qué puedes cocinar?").
  recetas(raciones: number): Observable<RecetaDespensa[]> {
    return this.http
      .get<{ items: RecetaDespensa[] }>('/api/despensa/recetas', {
        params: new HttpParams().set('raciones', raciones),
        headers: this.cabeceras(),
      })
      .pipe(map((respuesta) => respuesta.items));
  }

  // SCRUM-55: qué tengo y qué me falta de una receta (ficha).
  disponibilidadReceta(recetaId: number, raciones: number): Observable<Disponibilidad> {
    return this.http
      .get<{ disponibilidad: Disponibilidad }>(`/api/despensa/recetas/${recetaId}`, {
        params: new HttpParams().set('raciones', raciones),
        headers: this.cabeceras(),
      })
      .pipe(map((respuesta) => respuesta.disponibilidad));
  }
}
