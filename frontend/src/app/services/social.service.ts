import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import {
  Amigo,
  RecetasRecibidasRespuesta,
  SolicitudesRespuesta,
  UsuarioBusqueda,
} from '../models/social';

@Injectable({ providedIn: 'root' })
export class SocialService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/social';

  buscarUsuarios(texto: string) {
    return this.http.get<{ usuarios: UsuarioBusqueda[] }>(
      `${this.apiUrl}/usuarios`,
      {
        headers: this.obtenerCabeceras(),
        params: { q: texto.trim() },
      }
    );
  }

  listarAmigos() {
    return this.http.get<{ amigos: Amigo[] }>(
      `${this.apiUrl}/amigos`,
      { headers: this.obtenerCabeceras() }
    );
  }

  listarSolicitudes() {
    return this.http.get<SolicitudesRespuesta>(
      `${this.apiUrl}/solicitudes`,
      { headers: this.obtenerCabeceras() }
    );
  }

  enviarSolicitud(destinatarioId: number) {
    return this.http.post(
      `${this.apiUrl}/solicitudes`,
      { destinatario_id: destinatarioId },
      { headers: this.obtenerCabeceras() }
    );
  }

  aceptarSolicitud(solicitudId: number) {
    return this.http.patch(
      `${this.apiUrl}/solicitudes/${solicitudId}/aceptar`,
      {},
      { headers: this.obtenerCabeceras() }
    );
  }

  eliminarSolicitud(solicitudId: number) {
    return this.http.delete<void>(
      `${this.apiUrl}/solicitudes/${solicitudId}`,
      { headers: this.obtenerCabeceras() }
    );
  }

  eliminarAmistad(amistadId: number) {
    return this.http.delete<void>(
      `${this.apiUrl}/amigos/${amistadId}`,
      { headers: this.obtenerCabeceras() }
    );
  }

  compartirReceta(receptorId: number, recetaId: number) {
    return this.http.post(
      `${this.apiUrl}/recetas-compartidas`,
      {
        receptor_id: receptorId,
        receta_id: recetaId,
      },
      { headers: this.obtenerCabeceras() }
    );
  }

  listarRecetasRecibidas(pagina = 1) {
    return this.http.get<RecetasRecibidasRespuesta>(
      `${this.apiUrl}/recetas-compartidas`,
      {
        headers: this.obtenerCabeceras(),
        params: { pagina: String(pagina) },
      }
    );
  }

  eliminarRecetaRecibida(envioId: number) {
    return this.http.delete<void>(
      `${this.apiUrl}/recetas-compartidas/${envioId}`,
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