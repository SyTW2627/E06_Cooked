import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ResenasService } from '../../app/services/resenas.service';
import { Pagina } from '../../app/models/catalogo';
import { ResenaPropia } from '../../app/models/resena';

describe('ResenasService', () => {
  let servicio: ResenasService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('token', 'token-de-prueba');

    TestBed.configureTestingModule({
      providers: [
        ResenasService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    servicio = TestBed.inject(ResenasService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      localStorage.removeItem('token');
    }
  });

  describe('mis reseñas', () => {
    it('consulta mis reseñas con autenticación y paginación predeterminada', () => {
      const respuesta: Pagina<ResenaPropia> = {
        items: [
          {
            id: 19,
            puntuacion: 4,
            comentario: 'Me gustó la receta',
            creado_en: '2026-11-12T20:17:17.336Z',
            actualizado_en: '2026-11-12T20:17:17.336Z',
            receta_id: 2,
            receta_titulo: 'Arroz cremoso con setas',
          },
        ],
        total: 1,
        pagina: 1,
        limite: 5,
      };

      let resultado: Pagina<ResenaPropia> | undefined;

      servicio.listarMias().subscribe(res => {
        resultado = res;
      });

      const peticion = http.expectOne(
        req => req.url === '/api/usuario/me/resenas'
      );

      expect(peticion.request.method).toBe('GET');
      expect(peticion.request.headers.get('Authorization'))
        .toBe('Bearer token-de-prueba');
      expect(peticion.request.params.get('pagina')).toBe('1');
      expect(peticion.request.params.get('limite')).toBe('5');

      peticion.flush(respuesta);

      expect(resultado).toEqual(respuesta);
    });

    it('envía la página y el límite solicitados', () => {
      servicio.listarMias(2, 3).subscribe();

      const peticion = http.expectOne(
        req => req.url === '/api/usuario/me/resenas'
      );

      expect(peticion.request.params.get('pagina')).toBe('2');
      expect(peticion.request.params.get('limite')).toBe('3');

      peticion.flush({
        items: [],
        total: 0,
        pagina: 2,
        limite: 3,
      });
    });

    it('devuelve una lista vacía cuando el usuario no tiene reseñas', () => {
      let resultado: Pagina<ResenaPropia> | undefined;

      servicio.listarMias().subscribe(res => {
        resultado = res;
      });

      const peticion = http.expectOne(
        req => req.url === '/api/usuario/me/resenas'
      );

      peticion.flush({
        items: [],
        total: 0,
        pagina: 1,
        limite: 5,
      });

      expect(resultado?.items).toEqual([]);
      expect(resultado?.total).toBe(0);
    });

    it('omite Authorization si no hay token y propaga el rechazo de la API', () => {
      localStorage.removeItem('token');

      let estadoError: number | undefined;

      servicio.listarMias().subscribe({
        error: error => {
          estadoError = error.status;
        },
      });

      const peticion = http.expectOne(
        req => req.url === '/api/usuario/me/resenas'
      );

      expect(peticion.request.headers.has('Authorization')).toBe(false);

      peticion.flush(
        { error: 'Sesión no válida o caducada' },
        { status: 401, statusText: 'Unauthorized' }
      );

      expect(estadoError).toBe(401);
    });
  });

  describe('reseñas de una receta', () => {
    it('lista las reseñas de la receta con página, límite y orden', () => {
      servicio.listar(5, 2, 5, 'valoradas').subscribe();

      const peticion = http.expectOne(r => r.url === '/api/recetas/5/resenas');
      expect(peticion.request.method).toBe('GET');
      expect(peticion.request.params.get('pagina')).toBe('2');
      expect(peticion.request.params.get('limite')).toBe('5');
      expect(peticion.request.params.get('orden')).toBe('valoradas');
      peticion.flush({ items: [], total: 0, pagina: 2, limite: 5, distribucion: [0, 0, 0, 0, 0] });
    });

    it('guarda la reseña con POST y el token de la sesión', () => {
      servicio.guardar(5, 4, 'Muy rica').subscribe();

      const peticion = http.expectOne('/api/recetas/5/resenas');
      expect(peticion.request.method).toBe('POST');
      expect(peticion.request.body).toEqual({ puntuacion: 4, comentario: 'Muy rica' });
      expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
      peticion.flush({});
    });

    it('elimina la reseña con DELETE y el token de la sesión', () => {
      servicio.eliminar(5).subscribe();

      const peticion = http.expectOne('/api/recetas/5/resenas');
      expect(peticion.request.method).toBe('DELETE');
      expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
      peticion.flush(null);
    });
  });
});