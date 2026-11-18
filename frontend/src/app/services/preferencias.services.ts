import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Preferencias } from '../models/preferencias';

@Injectable({ providedIn: 'root' })
export class PreferenciasService {
  private http = inject(HttpClient);

  private cabeceras(): HttpHeaders {
    const token = localStorage.getItem('token');
    let headers = new HttpHeaders();

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }

  obtener(): Observable<Preferencias> {
    return this.http
      .get<{ preferencias: Preferencias }>('/api/usuario/me/preferencias', {
        headers: this.cabeceras(),
      })
      .pipe(map(respuesta => respuesta.preferencias));
  }

  guardar(preferencias: Preferencias): Observable<Preferencias> {
    return this.http
      .put<{ message: string; preferencias: Preferencias }>(
        '/api/usuario/me/preferencias',
        preferencias,
        { headers: this.cabeceras() }
      )
      .pipe(map(respuesta => respuesta.preferencias));
  }
}