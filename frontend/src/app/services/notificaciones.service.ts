import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Notificacion } from '../models/notificacion';

@Injectable({ providedIn: 'root' })
export class NotificacionesService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/notificaciones';

  listar() {
    return this.http.get<{ notificaciones: Notificacion[] }>(
      this.apiUrl,
      { headers: this.obtenerCabeceras() }
    );
  }

  contarNoLeidas() {
    return this.http.get<{ total: number }>(
      `${this.apiUrl}/no-leidas`,
      { headers: this.obtenerCabeceras() }
    );
  }

  marcarLeidas() {
    return this.http.post<void>(
      `${this.apiUrl}/leidas`,
      {},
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
