import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RecetasService } from '../../app/services/recetas.service';
import { Receta } from '../../app/models/receta';
import { NuevaReceta } from '../../app/models/nueva-receta';
import {
  FiltrosCatalogo,
  Pagina,
  RecetaResumen,
} from '../../app/models/catalogo';

describe('RecetasService', () => {
  let servicio: RecetasService;
  let http: HttpTestingController;

  const filtrosBase: FiltrosCatalogo = {
    q: '',
    categorias: [],
    tiempoMax: '',
    pagina: 1,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        RecetasService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    servicio = TestBed.inject(RecetasService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  describe('listar por autor', () => {
    it('envía el autor solicitado y devuelve las recetas recibidas', () => {
      const respuesta: Pagina<RecetaResumen> = {
        items: [
          {
            id: 4,
            titulo: 'Pasta al pesto',
            imagen_url: null,
            tiempo_preparacion_min: 25,
            dificultad: 'facil',
            valoracion_media: 4,
            num_resenas: 3,
          },
        ],
        total: 1,
        pagina: 1,
        limite: 8,
      };

      let resultado: Pagina<RecetaResumen> | undefined;

      servicio.listar({
        ...filtrosBase,
        autorId: 4,
      }).subscribe(res => {
        resultado = res;
      });

      const peticion = http.expectOne(
        req => req.url === '/api/recetas'
      );

      expect(peticion.request.method).toBe('GET');
      expect(peticion.request.params.get('autor_id')).toBe('4');
      expect(peticion.request.params.get('pagina')).toBe('1');
      expect(peticion.request.params.get('limite')).toBe('8');

      peticion.flush(respuesta);

      expect(resultado).toEqual(respuesta);
    });

    it('omite el autor y los filtros vacíos en el catálogo general', () => {
      servicio.listar(filtrosBase).subscribe();

      const peticion = http.expectOne(
        req => req.url === '/api/recetas'
      );

      expect(peticion.request.params.has('autor_id')).toBe(false);
      expect(peticion.request.params.has('q')).toBe(false);
      expect(peticion.request.params.has('tiempo_max')).toBe(false);
      expect(peticion.request.params.has('categoria')).toBe(false);

      peticion.flush({
        items: [],
        total: 0,
        pagina: 1,
        limite: 8,
      });
    });

    it('combina el autor con búsqueda, categorías, tiempo y página', () => {
      servicio.listar({
        q: 'pasta',
        categorias: [2, 5],
        tiempoMax: '30',
        pagina: 2,
        autorId: 4,
      }).subscribe();

      const peticion = http.expectOne(
        req => req.url === '/api/recetas'
      );

      const params = peticion.request.params;

      expect(params.get('autor_id')).toBe('4');
      expect(params.get('q')).toBe('pasta');
      expect(params.getAll('categoria')).toEqual(['2', '5']);
      expect(params.get('tiempo_max')).toBe('30');
      expect(params.get('pagina')).toBe('2');

      peticion.flush({
        items: [],
        total: 0,
        pagina: 2,
        limite: 8,
      });
    });

    it('devuelve una lista vacía cuando la API no encuentra recetas', () => {
      let resultado: Pagina<RecetaResumen> | undefined;

      servicio.listar({
        ...filtrosBase,
        autorId: 99,
      }).subscribe(res => {
        resultado = res;
      });

      const peticion = http.expectOne(
        req => req.url === '/api/recetas'
      );

      peticion.flush({
        items: [],
        total: 0,
        pagina: 1,
        limite: 8,
      });

      expect(resultado?.items).toEqual([]);
      expect(resultado?.total).toBe(0);
    });

    it('propaga el error cuando la API rechaza el autor', () => {
      let estadoError: number | undefined;

      servicio.listar({
        ...filtrosBase,
        autorId: -1,
      }).subscribe({
        error: error => {
          estadoError = error.status;
        },
      });

      const peticion = http.expectOne(
        req => req.url === '/api/recetas'
      );

      expect(peticion.request.params.get('autor_id')).toBe('-1');

      peticion.flush(
        { error: 'autor_id inválido' },
        { status: 400, statusText: 'Bad Request' }
      );

      expect(estadoError).toBe(400);
    });
  });

  describe('obtener', () => {
    it('pide la receta por su id con GET y devuelve lo que responde la API', () => {
      const receta = { id: 5, titulo: 'Arroz' } as Receta;
      let resultado: Receta | undefined;

      servicio.obtener(5).subscribe(r => (resultado = r));

      const peticion = http.expectOne('/api/recetas/5');
      expect(peticion.request.method).toBe('GET');
      peticion.flush(receta);

      expect(resultado).toEqual(receta);
    });

    it('propaga el error 404 si la receta no existe', () => {
      let estado: number | undefined;

      servicio.obtener(999).subscribe({ error: e => (estado = e.status) });
      http.expectOne('/api/recetas/999').flush({}, { status: 404, statusText: 'Not Found' });

      expect(estado).toBe(404);
    });
  });

  describe('crear y subir imagen', () => {
    beforeEach(() => localStorage.setItem('token', 'token-de-prueba'));
    afterEach(() => localStorage.removeItem('token'));

    it('envía la receta con POST y el token de la sesión', () => {
      const nueva = { titulo: 'Arroz' } as NuevaReceta;
      let id: number | undefined;

      servicio.crear(nueva).subscribe(r => (id = r.id));

      const peticion = http.expectOne('/api/recetas');
      expect(peticion.request.method).toBe('POST');
      expect(peticion.request.body).toEqual(nueva);
      expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
      peticion.flush({ id: 9 });

      expect(id).toBe(9);
    });

    it('no envía Authorization si no hay sesión', () => {
      localStorage.removeItem('token');

      servicio.crear({} as NuevaReceta).subscribe();

      const peticion = http.expectOne('/api/recetas');
      expect(peticion.request.headers.has('Authorization')).toBe(false);
      peticion.flush({ id: 1 });
    });

    it('sube la imagen como FormData con el token de la sesión', () => {
      const archivo = new File(['x'], 'plato.png', { type: 'image/png' });

      servicio.subirImagen(9, archivo).subscribe();

      const peticion = http.expectOne('/api/recetas/9/imagen');
      expect(peticion.request.method).toBe('POST');
      expect((peticion.request.body as FormData).get('imagen')).toBe(archivo);
      expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
      peticion.flush({ message: 'ok', receta: { id: 9, imagen_url: '/img/9.png' } });
    });
  });
});