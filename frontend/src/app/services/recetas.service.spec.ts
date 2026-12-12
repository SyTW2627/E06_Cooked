import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

  const preparar = () => {
    TestBed.configureTestingModule({
      providers: [
        RecetasService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    servicio = TestBed.inject(RecetasService);
    http = TestBed.inject(HttpTestingController);
  };
  beforeEach(preparar);

  const limpiar = () => {
    http.verify();
  };
  afterEach(limpiar);

  function reiniciar() {
    limpiar();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  describe('listar por autor', () => {
    it('envía el autor solicitado y devuelve las recetas recibidas, omite el autor y los filtros vacíos en el catálogo general, combina el autor con búsqueda, categorías, tiempo y página y devuelve una lista vacía cuando la API no encuentra recetas', () => {
      {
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
      }

      reiniciar();

      {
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
      }

      reiniciar();

      {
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
      }

      reiniciar();

      {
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
      }
    }, 15_000);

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
    it('pide la receta por su id con GET y devuelve lo que responde la API y propaga el error 404 si la receta no existe', () => {
      const receta = { id: 5, titulo: 'Arroz' } as Receta;
      let resultado: Receta | undefined;

      servicio.obtener(5).subscribe(r => (resultado = r));

      const peticion = http.expectOne('/api/recetas/5');
      expect(peticion.request.method).toBe('GET');
      peticion.flush(receta);

      expect(resultado).toEqual(receta);

      reiniciar();

      let estado: number | undefined;

      servicio.obtener(999).subscribe({ error: e => (estado = e.status) });
      http.expectOne('/api/recetas/999').flush({}, { status: 404, statusText: 'Not Found' });

      expect(estado).toBe(404);
    }, 15_000);
  });

  describe('crear y subir imagen', () => {
    const prepararPrueba = () => localStorage.setItem('token', 'token-de-prueba');
    beforeEach(prepararPrueba);
    const limpiarPrueba = () => localStorage.removeItem('token');
    afterEach(limpiarPrueba);

    function reiniciar() {
      limpiarPrueba();
      limpiar();
      vi.clearAllMocks();
      TestBed.resetTestingModule();
      preparar();
      prepararPrueba();
    }

    it('envía la receta con POST y el token de la sesión, no envía Authorization si no hay sesión y sube la imagen como FormData con el token de la sesión', () => {
      {
        const nueva = { titulo: 'Arroz' } as NuevaReceta;
        let id: number | undefined;

        servicio.crear(nueva).subscribe(r => (id = r.id));

        const peticion = http.expectOne('/api/recetas');
        expect(peticion.request.method).toBe('POST');
        expect(peticion.request.body).toEqual(nueva);
        expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
        peticion.flush({ id: 9 });

        expect(id).toBe(9);
      }

      reiniciar();

      {
        localStorage.removeItem('token');

        servicio.crear({} as NuevaReceta).subscribe();

        const peticion = http.expectOne('/api/recetas');
        expect(peticion.request.headers.has('Authorization')).toBe(false);
        peticion.flush({ id: 1 });
      }

      reiniciar();

      {
        const archivo = new File(['x'], 'plato.png', { type: 'image/png' });

        servicio.subirImagen(9, archivo).subscribe();

        const peticion = http.expectOne('/api/recetas/9/imagen');
        expect(peticion.request.method).toBe('POST');
        expect((peticion.request.body as FormData).get('imagen')).toBe(archivo);
        expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
        peticion.flush({ message: 'ok', receta: { id: 9, imagen_url: '/img/9.png' } });
      }
    }, 15_000);
  });

  describe('editar e imágenes de los pasos', () => {
    const limpiar2 = () => localStorage.removeItem('token');
    afterEach(limpiar2);

    function reiniciar() {
      limpiar2();
      limpiar();
      vi.clearAllMocks();
      TestBed.resetTestingModule();
      preparar();
    }

    it('edita con PUT y sube o quita la imagen de un paso con el token de la sesión y sin sesión no envía Authorization al editar ni al subir imágenes', () => {
      {
        localStorage.setItem('token', 'token-de-prueba');
        const archivo = new File(['x'], 'paso.png', { type: 'image/png' });
        let id: number | undefined;

        servicio.editar(9, { titulo: 'Arroz' } as NuevaReceta).subscribe(r => (id = r.id));
        servicio.subirImagenPaso(9, 2, archivo).subscribe();
        servicio.quitarImagenPaso(9, 2).subscribe();

        const edicion = http.expectOne('/api/recetas/9');
        expect(edicion.request.method, 'editar').toBe('PUT');
        expect(edicion.request.body, 'editar').toEqual({ titulo: 'Arroz' });
        expect(edicion.request.headers.get('Authorization'), 'editar').toBe('Bearer token-de-prueba');
        edicion.flush({ id: 9 });
        expect(id, 'respuesta de editar').toBe(9);

        const [subida, borrado] = http.match('/api/recetas/9/pasos/2/imagen');
        expect(subida.request.method, 'subir imagen del paso').toBe('POST');
        expect((subida.request.body as FormData).get('imagen'), 'subir imagen del paso').toBe(archivo);
        expect(subida.request.headers.get('Authorization'), 'subir imagen del paso').toBe('Bearer token-de-prueba');
        expect(borrado.request.method, 'quitar imagen del paso').toBe('DELETE');
        expect(borrado.request.headers.get('Authorization'), 'quitar imagen del paso').toBe('Bearer token-de-prueba');
        subida.flush({ message: 'ok', paso: { id: 2, imagen_url: '/img/p2.png' } });
        borrado.flush({});
      }

      reiniciar();

      {
        const archivo = new File(['x'], 'plato.png', { type: 'image/png' });

        servicio.editar(9, {} as NuevaReceta).subscribe();
        servicio.subirImagen(9, archivo).subscribe();
        servicio.subirImagenPaso(9, 2, archivo).subscribe();

        const peticiones = [
          http.expectOne('/api/recetas/9'),
          http.expectOne('/api/recetas/9/imagen'),
          http.expectOne('/api/recetas/9/pasos/2/imagen'),
        ];
        peticiones.forEach(peticion => {
          expect(peticion.request.headers.has('Authorization'), peticion.request.url).toBe(false);
          peticion.flush({});
        });
      }
    }, 15_000);
  });
});