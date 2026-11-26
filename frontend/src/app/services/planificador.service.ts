import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Menu, MenuGuardar } from '../models/planificador';

@Injectable({ providedIn: 'root' })
export class PlanificadorService {
    private http = inject(HttpClient);

    obtenerMenu(fechaInicio: string): Observable<Menu> {
        return this.http
            .get<{ menu: Menu }>(`/api/planificador/${fechaInicio}`, this.opciones())
            .pipe(map((respuesta) => respuesta.menu));
    }

    guardarMenu(fechaInicio: string, menu: MenuGuardar): Observable<Menu> {
        return this.http
            .put<{ menu: Menu }>(`/api/planificador/${fechaInicio}`, menu, this.opciones())
            .pipe(map((respuesta) => respuesta.menu));
    }

    private opciones() {
        const token = localStorage.getItem('token');
        let headers = new HttpHeaders();

        if (token) {
            headers = headers.set('Authorization', `Bearer ${token}`);
        }

        return { headers };
    }
}