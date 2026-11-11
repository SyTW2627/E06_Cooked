import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  CambiosPerfil,
  CambioContrasena,
  CambioContrasenaRespuesta,
  PerfilRespuesta,
} from '../models/usuario';

import {
  EstadisticasPerfilRespuesta
} from '../models/estadisticas';

@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private http = inject(HttpClient);
  private readonly apiUrl = '/api/usuario';

  obtenerMiPerfil(): Observable<PerfilRespuesta> {
    return this.http.get<PerfilRespuesta>(
      `${this.apiUrl}/me`,
      { headers: this.obtenerCabeceras() }
    );
  }

  actualizarMiPerfil(
    cambios: CambiosPerfil
  ): Observable<PerfilRespuesta> {
    return this.http.patch<PerfilRespuesta>(
      `${this.apiUrl}/me`,
      cambios,
      { headers: this.obtenerCabeceras() }
    );
  }

  // Gestion de contraseña
  cambiarContrasena(datos: CambioContrasena):
    Observable<CambioContrasenaRespuesta> {
    const { contrasena_actual, contrasena_nueva } = datos;
      return this.http.patch<CambioContrasenaRespuesta>(
        `${this.apiUrl}/me/contrasena`,
        { contrasena_actual, contrasena_nueva },
        { headers: this.obtenerCabeceras() }
      );
  }

  subirAvatar(archivo: File): Observable<PerfilRespuesta> {
    const formulario = new FormData();
    formulario.append('avatar', archivo);

    return this.http.post<PerfilRespuesta>(
      `${this.apiUrl}/me/avatar`,
      formulario,
      { headers: this.obtenerCabeceras() }
    );
  }

  obtenerMisEstadisticas(): Observable<EstadisticasPerfilRespuesta> {
    return this.http.get<EstadisticasPerfilRespuesta>(
      `${this.apiUrl}/me/estadisticas`,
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