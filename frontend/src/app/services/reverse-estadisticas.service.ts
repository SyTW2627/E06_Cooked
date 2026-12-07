import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import {
  EstadisticasReverse,
  PeriodoEstadisticas,
  RespuestaEstadisticasReverse,
} from '../models/reverse-estadisticas';

@Injectable({
  providedIn: 'root',
})
export class ReverseEstadisticasService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = '/api/reverse/estadisticas';

  obtenerEstadisticas(
    periodo: PeriodoEstadisticas = '7'
  ): Observable<EstadisticasReverse> {
    const token = localStorage.getItem('token');

    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`,
    });

    return this.http
      .get<RespuestaEstadisticasReverse>(this.apiUrl, {
        headers,
        params: { periodo },
      })
      .pipe(map(respuesta => respuesta.estadisticas));
  }
}