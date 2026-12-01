import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Afinidad } from '../models/afinidad';

// Afinidad de una receta para el usuario de la sesión (SCRUM-116). Sin sesión, el back responde 401.
@Injectable({ providedIn: 'root' })
export class AfinidadService {
  private http = inject(HttpClient);

  obtener(recetaId: number): Observable<Afinidad> {
    const token = localStorage.getItem('token');
    const headers = token
      ? new HttpHeaders().set('Authorization', `Bearer ${token}`)
      : new HttpHeaders();

    return this.http
      .get<{ afinidad: Afinidad }>(`/api/recetas/${recetaId}/afinidad`, { headers })
      .pipe(map((respuesta) => respuesta.afinidad));
  }
}
