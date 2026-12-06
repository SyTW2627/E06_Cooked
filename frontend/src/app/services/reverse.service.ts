import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  SolicitudReverse,
  RecomendacionReverse,
  RespuestaReverse,
} from '../models/reverse';

@Injectable({ providedIn: 'root' })
export class ReverseService {
  private http = inject(HttpClient);

  obtener(solicitud: SolicitudReverse): Observable<RecomendacionReverse[]> {
    const token = localStorage.getItem('token');
    let headers = new HttpHeaders();

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return this.http
      .post<RespuestaReverse>(
        '/api/reverse/recomendaciones',
        solicitud,
        { headers },
      )
      .pipe(map((respuesta) => respuesta.recomendaciones));
  }
}