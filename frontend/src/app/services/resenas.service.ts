import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PaginaResenas, ResenaPropia } from '../models/resena';
import { Pagina } from '../models/catalogo';

@Injectable({ providedIn: 'root' })
export class ResenasService {
  private http = inject(HttpClient);

  listar(recetaId: number, pagina: number, limite = 5, orden = 'recientes'): Observable<PaginaResenas> {
    const params = new HttpParams().set('pagina', pagina).set('limite', limite).set('orden', orden);
    return this.http.get<PaginaResenas>(`/api/recetas/${recetaId}/resenas`, { params });
  }

  // Crea la reseña o la edita si ya tenía una
  guardar(recetaId: number, puntuacion: number, comentario: string): Observable<unknown> {
    return this.http.post(
      `/api/recetas/${recetaId}/resenas`,
      { puntuacion, comentario },
      { headers: this.cabeceras() },
    );
  }

  // Borra la reseña del usuario con sesión
  eliminar(recetaId: number): Observable<void> {
    return this.http.delete<void>(`/api/recetas/${recetaId}/resenas`, { headers: this.cabeceras() });
  }

  listarMias(
    pagina = 1,
    limite = 5
  ): Observable<Pagina<ResenaPropia>> {
      const params = new HttpParams()
        .set('pagina', pagina)
        .set('limite', limite);

      return this.http.get<Pagina<ResenaPropia>>(
        '/api/usuario/me/resenas',
        {
          params,
          headers: this.cabeceras(),
        }
      );
  }

  private cabeceras(): HttpHeaders {
    const token = localStorage.getItem('token');
    let headers = new HttpHeaders();
    if (token) headers = headers.set('Authorization', `Bearer ${token}`);
    return headers;
  }
}