import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Receta } from '../models/receta';

@Injectable({ providedIn: 'root' })
export class RecetasService {
  private http = inject(HttpClient);

  obtener(id: number) {
    return this.http.get<Receta>(`/api/recetas/${id}`);
  }
}