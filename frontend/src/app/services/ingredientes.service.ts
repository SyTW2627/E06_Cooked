import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { IngredienteBusqueda } from '../models/ingredientes';

@Injectable({ providedIn: 'root' })
export class IngredientesService {
  private http = inject(HttpClient);

  buscar(q: string): Observable<IngredienteBusqueda[]> {
  const token = localStorage.getItem('token');
  let headers = new HttpHeaders();

  if (token) {
    headers = headers.set('Authorization', `Bearer ${token}`);
  }

  return this.http.get<IngredienteBusqueda[]>('/api/ingredientes', {
    params: new HttpParams().set('q', q),
    headers,
  });
}

  porIds(ids: number[]): Observable<IngredienteBusqueda[]> {
  const token = localStorage.getItem('token');
  let headers = new HttpHeaders();

  if (token) {
    headers = headers.set('Authorization', `Bearer ${token}`);
  }

  return this.http.get<IngredienteBusqueda[]>('/api/ingredientes', {
    params: new HttpParams().set('ids', ids.join(',')),
    headers,
  });
}
}
