import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Menu, MenuGuardar, Propuesta, ListaCompra, ResultadoCompletar, Franja } from '../models/planificador';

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

    obtenerPropuestas(opciones: {
        limite: number;
        personas: number;
        excluir: number[];
        priorizarDespensa: boolean;
    }): Observable<Propuesta[]> {
        let params = new HttpParams()
        .set('limite', opciones.limite)
        .set('personas', opciones.personas)
        .set('priorizar_despensa', opciones.priorizarDespensa);

        if (opciones.excluir.length > 0) {
        params = params.set('excluir', opciones.excluir.join(','));
        }

        return this.http
        .get<{ propuestas: Propuesta[] }>('/api/planificador/propuestas', {
            ...this.opciones(),
            params,
        })
        .pipe(map((respuesta) => respuesta.propuestas));
    }

    obtenerLista(fechaInicio: string): Observable<ListaCompra> {
        return this.http
        .get<{ lista: ListaCompra }>(`/api/planificador/${fechaInicio}/lista`, this.opciones())
        .pipe(map((respuesta) => respuesta.lista));
    }

    generarLista(fechaInicio: string, usarDespensa: boolean): Observable<ListaCompra> {
        return this.http
        .post<{ lista: ListaCompra }>(
            `/api/planificador/${fechaInicio}/lista`,
            { usar_despensa: usarDespensa },
            this.opciones()
        )
        .pipe(map((respuesta) => respuesta.lista));
    }

      actualizarItem(
        fechaInicio: string,
        itemId: number,
        cambios: { comprado?: boolean; cantidad?: number }
    ): Observable<ListaCompra> {
        return this.http
        .patch<{ lista: ListaCompra }>(
            `/api/planificador/${fechaInicio}/lista/${itemId}`,
            cambios,
            this.opciones()
        )
        .pipe(map((respuesta) => respuesta.lista));
    }

    quitarItem(fechaInicio: string, itemId: number): Observable<ListaCompra> {
        return this.http
        .delete<{ lista: ListaCompra }>(
            `/api/planificador/${fechaInicio}/lista/${itemId}`,
            this.opciones()
        )
        .pipe(map((respuesta) => respuesta.lista));
    }

    completarPlato(fechaInicio: string, dia: number, franja: Franja): Observable<ResultadoCompletar> {
        return this.http.post<ResultadoCompletar>(
        `/api/planificador/${fechaInicio}/platos/${dia}/${franja}/completar`,
        {},
        this.opciones()
        );
    }

    completarSemana(fechaInicio: string): Observable<ResultadoCompletar> {
        return this.http.post<ResultadoCompletar>(
        `/api/planificador/${fechaInicio}/completar`,
        {},
        this.opciones()
        );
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