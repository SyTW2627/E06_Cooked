import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlanificadorService } from './planificador.service';
import { MenuGuardar } from '../models/planificador';

const FECHA = '2026-12-07';
const BASE = '/api/planificador';

describe('PlanificadorService', () => {
    let servicio: PlanificadorService;
    let http: HttpTestingController;

    const preparar = () => {
        localStorage.clear();

        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting()],
        });

        servicio = TestBed.inject(PlanificadorService);
        http = TestBed.inject(HttpTestingController);
    };
    beforeEach(preparar);

    const limpiar = () => {
        http.verify();
        localStorage.clear();
    };
    afterEach(limpiar);

    function reiniciar() {
      limpiar();
      vi.clearAllMocks();
      TestBed.resetTestingModule();
      preparar();
    }

    describe('obtenerMenu', () => {
        it('pide el menú de la semana y devuelve el menú sin envoltorio', () => {
          const menu = { fecha_inicio: FECHA, num_personas: 2, platos: [] };
          let resultado: unknown;

          servicio.obtenerMenu(FECHA).subscribe((respuesta) => (resultado = respuesta));

          const peticion = http.expectOne({ url: `${BASE}/${FECHA}`, method: 'GET' });
          peticion.flush({ menu });

          expect(resultado).toEqual(menu);
        });
    });

    describe('guardarMenu', () => {
        it('envía el menú con PUT y devuelve el menú guardado', () => {
          const cuerpo = {
              num_personas: 2,
              platos: [{ dia: 1, franja: 'comida', receta_id: 5 }],
          } as unknown as MenuGuardar;
          const menu = { fecha_inicio: FECHA, num_personas: 2, platos: [] };
          let resultado: unknown;

          servicio.guardarMenu(FECHA, cuerpo).subscribe((respuesta) => (resultado = respuesta));

          const peticion = http.expectOne({ url: `${BASE}/${FECHA}`, method: 'PUT' });
          expect(peticion.request.body).toEqual(cuerpo);
          peticion.flush({ menu });

          expect(resultado).toEqual(menu);
        });
    });

    describe('obtenerPropuestas', () => {
        const buscar = () =>
            http.expectOne((peticion) => peticion.url === `${BASE}/propuestas` && peticion.method === 'GET');

        it('envía limite, personas y priorizar_despensa como parámetros, no envía excluir cuando la lista está vacía, envía excluir como ids separados por comas y devuelve las propuestas sin envoltorio', () => {
          {
            servicio
                .obtenerPropuestas({ limite: 3, personas: 2, excluir: [], priorizarDespensa: true })
                .subscribe();

            const peticion = buscar();

            expect(peticion.request.params.get('limite')).toBe('3');
            expect(peticion.request.params.get('personas')).toBe('2');
            expect(peticion.request.params.get('priorizar_despensa')).toBe('true');
            peticion.flush({ propuestas: [] });
          }

          reiniciar();

          {
            servicio
                .obtenerPropuestas({ limite: 3, personas: 2, excluir: [], priorizarDespensa: false })
                .subscribe();

            const peticion = buscar();

            expect(peticion.request.params.has('excluir')).toBe(false);
            expect(peticion.request.params.get('priorizar_despensa')).toBe('false');
            peticion.flush({ propuestas: [] });
          }

          reiniciar();

          {
            servicio
                .obtenerPropuestas({ limite: 3, personas: 2, excluir: [4, 8, 15], priorizarDespensa: true })
                .subscribe();

            const peticion = buscar();

            expect(peticion.request.params.get('excluir')).toBe('4,8,15');
            peticion.flush({ propuestas: [] });
          }

          reiniciar();

          {
            const propuestas = [
                { id: 1, titulo: 'Crepes', imagen_url: null, tiempo_preparacion_min: 20, aprovecha_despensa: true },
            ];
            let resultado: unknown;

            servicio
                .obtenerPropuestas({ limite: 3, personas: 2, excluir: [], priorizarDespensa: true })
                .subscribe((respuesta) => (resultado = respuesta));

            buscar().flush({ propuestas });

            expect(resultado).toEqual(propuestas);
          }
        }, 15_000);
    });

    describe('obtenerLista', () => {
        it('pide la lista de la semana y devuelve la lista sin envoltorio', () => {
          const lista = { fecha_inicio: FECHA, items: [] };
          let resultado: unknown;

          servicio.obtenerLista(FECHA).subscribe((respuesta) => (resultado = respuesta));

          http.expectOne({ url: `${BASE}/${FECHA}/lista`, method: 'GET' }).flush({ lista });

          expect(resultado).toEqual(lista);
        });
    });

    describe('generarLista', () => {
        it('envía usar_despensa = con POST', () => {
          for (const usarDespensa of [true, false]) {
            reiniciar();

            const lista = { fecha_inicio: FECHA, items: [] };
            let resultado: unknown;

            servicio.generarLista(FECHA, usarDespensa).subscribe((respuesta) => (resultado = respuesta));

            const peticion = http.expectOne({ url: `${BASE}/${FECHA}/lista`, method: 'POST' });
            expect(peticion.request.body).toEqual({ usar_despensa: usarDespensa });
            peticion.flush({ lista });

            expect(resultado).toEqual(lista);
          }
        }, 15_000);
    });

    describe('actualizarItem', () => {
        it('envía los cambios con PATCH a la línea indicada y permite enviar solo comprado', () => {
          {
            const lista = { fecha_inicio: FECHA, items: [] };
            let resultado: unknown;

            servicio
                .actualizarItem(FECHA, 5, { comprado: true, cantidad: 2 })
                .subscribe((respuesta) => (resultado = respuesta));

            const peticion = http.expectOne({ url: `${BASE}/${FECHA}/lista/5`, method: 'PATCH' });
            expect(peticion.request.body).toEqual({ comprado: true, cantidad: 2 });
            peticion.flush({ lista });

            expect(resultado).toEqual(lista);
          }

          reiniciar();

          {
            servicio.actualizarItem(FECHA, 5, { comprado: false }).subscribe();

            const peticion = http.expectOne({ url: `${BASE}/${FECHA}/lista/5`, method: 'PATCH' });
            expect(peticion.request.body).toEqual({ comprado: false });
            peticion.flush({ lista: {} });
          }
        }, 15_000);
    });

    describe('quitarItem', () => {
        it('elimina la línea con DELETE y devuelve la lista', () => {
          const lista = { fecha_inicio: FECHA, items: [] };
          let resultado: unknown;

          servicio.quitarItem(FECHA, 5).subscribe((respuesta) => (resultado = respuesta));

          http.expectOne({ url: `${BASE}/${FECHA}/lista/5`, method: 'DELETE' }).flush({ lista });

          expect(resultado).toEqual(lista);
        });
    });

    describe('completarPlato', () => {
        it('completa el hueco indicado con POST y devuelve la respuesta completa y usa la franja cena en la URL', () => {
          {
            const resultadoCompletar = {
                menu: { fecha_inicio: FECHA, num_personas: 2, platos: [] },
                despensa: { actualizados: 1, agotados: 0 },
            };
            let resultado: unknown;

            servicio.completarPlato(FECHA, 2, 'comida').subscribe((respuesta) => (resultado = respuesta));

            const peticion = http.expectOne({
                url: `${BASE}/${FECHA}/platos/2/comida/completar`,
                method: 'POST',
            });
            expect(peticion.request.body).toEqual({});
            peticion.flush(resultadoCompletar);

            expect(resultado).toEqual(resultadoCompletar);
          }

          reiniciar();

          {
            servicio.completarPlato(FECHA, 7, 'cena').subscribe();

            const peticion = http.expectOne({
                url: `${BASE}/${FECHA}/platos/7/cena/completar`,
                method: 'POST',
            });

            expect(peticion.request.url).toBe(
                `${BASE}/${FECHA}/platos/7/cena/completar`,
            );
            expect(peticion.request.method).toBe('POST');

            peticion.flush({});
          }
        }, 15_000);
    });

    describe('completarSemana', () => {
        it('completa la semana con POST y devuelve la respuesta completa', () => {
          const resultadoCompletar = {
              menu: { fecha_inicio: FECHA, num_personas: 2, platos: [] },
              despensa: { actualizados: 2, agotados: 1 },
          };
          let resultado: unknown;

          servicio.completarSemana(FECHA).subscribe((respuesta) => (resultado = respuesta));

          const peticion = http.expectOne({ url: `${BASE}/${FECHA}/completar`, method: 'POST' });
          expect(peticion.request.body).toEqual({});
          peticion.flush(resultadoCompletar);

          expect(resultado).toEqual(resultadoCompletar);
        });
    });

    describe('cabecera Authorization', () => {
        const llamadas: [string, (s: PlanificadorService) => Observable<unknown>][] = [
            ['obtenerMenu', (s) => s.obtenerMenu(FECHA)],
            ['guardarMenu', (s) => s.guardarMenu(FECHA, {} as MenuGuardar)],
            [
                'obtenerPropuestas',
                (s) => s.obtenerPropuestas({ limite: 3, personas: 2, excluir: [], priorizarDespensa: true }),
            ],
            ['obtenerLista', (s) => s.obtenerLista(FECHA)],
            ['generarLista', (s) => s.generarLista(FECHA, true)],
            ['actualizarItem', (s) => s.actualizarItem(FECHA, 5, { comprado: true })],
            ['quitarItem', (s) => s.quitarItem(FECHA, 5)],
            ['completarPlato', (s) => s.completarPlato(FECHA, 1, 'comida')],
            ['completarSemana', (s) => s.completarSemana(FECHA)],
        ];

        it('envía el token guardado (parte 1 de 2)', () => {
          for (const [_nombre, llamar] of llamadas.slice(0, 5)) {
            reiniciar();

            localStorage.setItem('token', 'abc123');

            llamar(servicio).subscribe();

            const peticion = http.expectOne(() => true);
            expect(peticion.request.headers.get('Authorization')).toBe('Bearer abc123');
            peticion.flush({});
          }
        }, 15_000);

        it('envía el token guardado (parte 2 de 2)', () => {
          for (const [_nombre, llamar] of llamadas.slice(5, 9)) {
            reiniciar();

            localStorage.setItem('token', 'abc123');

            llamar(servicio).subscribe();

            const peticion = http.expectOne(() => true);
            expect(peticion.request.headers.get('Authorization')).toBe('Bearer abc123');
            peticion.flush({});
          }
        }, 15_000);

        it('no envía la cabecera si no hay token (parte 1 de 2)', () => {
          for (const [_nombre, llamar] of llamadas.slice(0, 5)) {
            reiniciar();

            llamar(servicio).subscribe();

            const peticion = http.expectOne(() => true);
            expect(peticion.request.headers.has('Authorization')).toBe(false);
            peticion.flush({});
          }
        }, 15_000);

        it('no envía la cabecera si no hay token (parte 2 de 2)', () => {
          for (const [_nombre, llamar] of llamadas.slice(5, 9)) {
            reiniciar();

            llamar(servicio).subscribe();

            const peticion = http.expectOne(() => true);
            expect(peticion.request.headers.has('Authorization')).toBe(false);
            peticion.flush({});
          }
        }, 15_000);
    });

    describe('errores', () => {
        it('propaga el error HTTP al suscriptor', () => {
          let error: { status: number } | undefined;

          servicio.obtenerMenu(FECHA).subscribe({
              error: (e) => (error = e),
          });

          http
              .expectOne({ url: `${BASE}/${FECHA}`, method: 'GET' })
              .flush({ error: 'fallo' }, { status: 500, statusText: 'Server Error' });

          expect(error?.status).toBe(500);
        });
    });
});