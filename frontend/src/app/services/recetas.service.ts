import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Receta } from '../models/receta';
import { FiltrosCatalogo, Pagina, RecetaResumen } from '../models/catalogo';
import { NuevaReceta } from '../models/nueva-receta';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class RecetasService {
  private http = inject(HttpClient);

  obtener(id: number) {
    return this.http.get<Receta>(`/api/recetas/${id}`);
  }

  crear(receta: NuevaReceta): Observable<{ id: number }> {
    const token = localStorage.getItem('token');
    let headers = new HttpHeaders();

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return this.http.post<{ id: number }>('/api/recetas', receta, { headers });
  }

  editar(id: number, receta: NuevaReceta): Observable<{ id: number }> {
    const token = localStorage.getItem('token');
    let headers = new HttpHeaders();

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return this.http.put<{ id: number }>(
      `/api/recetas/${id}`,
      receta,
      { headers }
    );
  }

  subirImagen(id: number, archivo: File) {
    const formulario = new FormData();
    formulario.append('imagen', archivo);

    const token = localStorage.getItem('token');
    let headers = new HttpHeaders();

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return this.http.post<{
      message: string;
      receta: {
        id: number;
        imagen_url: string;
      };
    }>(
      `/api/recetas/${id}/imagen`,
      formulario,
      { headers }
    );
  }
  listar(f: FiltrosCatalogo) {
    let params = new HttpParams().set('pagina', f.pagina).set('limite', 8);
    if (f.q) params = params.set('q', f.q);
    if (f.tiempoMax) params = params.set('tiempo_max', f.tiempoMax);
    if (f.autorId !== undefined) {
      params = params.set('autor_id', f.autorId);
    }
    for (const id of f.categorias) params = params.append('categoria', id);

    return this.http.get<Pagina<RecetaResumen>>('/api/recetas', { params });
  }

  // Funciones para subir y quitar imagen de un paso de receta
  subirImagenPaso(
    recetaId: number,
    pasoId: number,
    archivo: File
  ): Observable<{
    message: string;
    paso: {
      id: number;
      imagen_url: string;
    };
  }> {
    const formulario = new FormData();
    formulario.append('imagen', archivo);

    return this.http.post<{
      message: string;
      paso: {
        id: number;
        imagen_url: string;
      };
    }>(
      `/api/recetas/${recetaId}/pasos/${pasoId}/imagen`,
      formulario,
      this.opcionesImagenPaso()
    );
  }

  quitarImagenPaso(
    recetaId: number,
    pasoId: number
  ): Observable<void> {
    return this.http.delete<void>(
      `/api/recetas/${recetaId}/pasos/${pasoId}/imagen`,
      this.opcionesImagenPaso()
    );
  }

  private opcionesImagenPaso() {
    const token = localStorage.getItem('token');
    let headers = new HttpHeaders();

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return { headers };
  }
}