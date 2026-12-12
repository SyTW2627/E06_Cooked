import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CrearReceta } from './crear-receta';
import { RecetasService } from '../../services/recetas.service';
import { CategoriasService } from '../../services/categorias.service';
import { Receta } from '../../models/receta';

describe('CrearReceta', () => {
  const recetas = {
    obtener: vi.fn(),
    crear: vi.fn(),
    editar: vi.fn(),
    subirImagen: vi.fn(),
    subirImagenPaso: vi.fn(),
    quitarImagenPaso: vi.fn(),
  };
  const categorias = { listar: vi.fn() };
  const router = { navigate: vi.fn() };
  const ruta = { snapshot: { paramMap: convertToParamMap({}) } };

  const postres = { id: 1, nombre: 'Postres' };
  const png = new File(['x'], 'plato.png', { type: 'image/png' });

  const guardada = {
    id: 9,
    titulo: 'Arroz',
    descripcion: null,
    raciones: 2,
    tiempo_preparacion_min: 30,
    dificultad: 'facil',
    categorias: [postres],
    ingredientes: [
      { id: 20, nombre: 'arroz', cantidad: 200, unidad: 'g' },
      { id: 50, nombre: 'sal', cantidad: null, unidad: null },
    ],
    pasos: [
      { id: 1, numero: 1, instruccion: 'Cocer', temporizador_segundos: 120, imagen_url: '/img/p1.png' },
      { id: 2, numero: 2, instruccion: 'Servir', temporizador_segundos: null, imagen_url: null },
    ],
  } as unknown as Receta;

  const evento = (archivo?: File) =>
    ({ target: { files: archivo ? [archivo] : [], value: 'C:\\plato.png' } }) as unknown as Event;

  function crearComponente() {
    const componente = TestBed.runInInjectionContext(() => new CrearReceta());
    componente.ngOnInit();
    return componente;
  }

  function crearEdicion() {
    ruta.snapshot.paramMap = convertToParamMap({ id: '9' });
    recetas.obtener.mockReturnValue(of(guardada));
    return crearComponente();
  }

  function rellenar(componente: CrearReceta) {
    componente.titulo.set('Arroz con leche');
    componente.cambiarPaso(0, 'Cocer el arroz');
    componente.cambiarIngrediente(0, 'nombre', 'arroz');
    componente.cambiarIngrediente(0, 'cantidad', '200');
    componente.anadirIngrediente();
    componente.cambiarIngrediente(1, 'nombre', 'sal');
  }

  const prepararPrueba = () => {
    vi.resetAllMocks();
    localStorage.setItem('token', 'token-de-prueba');
    localStorage.setItem('token_expira', String(Date.now() + 60 * 60 * 1000));
    ruta.snapshot.paramMap = convertToParamMap({});
    categorias.listar.mockReturnValue(of([postres]));
    router.navigate.mockResolvedValue(true);
    URL.createObjectURL = vi.fn(() => 'blob:vista');
    URL.revokeObjectURL = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        { provide: ActivatedRoute, useValue: ruta },
        { provide: Router, useValue: router },
        { provide: RecetasService, useValue: recetas },
        { provide: CategoriasService, useValue: categorias },
      ],
    });
  };
  beforeEach(prepararPrueba);

  const limpiar = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('token_expira');
  };
  afterEach(limpiar);

  function reiniciar() {
    limpiar();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    prepararPrueba();
  }

  it('sin sesión no carga nada y avisa si fallan las categorías, el id o la receta a editar, valida el formulario antes de enviar y, si es válido, crea la receta y abre su ficha y en edición carga la receta en el formulario y la guarda con editar', async () => {
    localStorage.removeItem('token');
    expect(crearComponente().haySesion(), 'sin sesión').toBe(false);
    expect(categorias.listar).not.toHaveBeenCalled();

    localStorage.setItem('token', 'token-de-prueba');
    categorias.listar.mockReturnValue(throwError(() => new Error('caída')));
    expect(crearComponente().error(), 'categorías').toBe('No se pudieron cargar las categorías.');

    categorias.listar.mockReturnValue(of([postres]));
    ruta.snapshot.paramMap = convertToParamMap({ id: 'abc' });
    expect(crearComponente().error(), 'id no válido').toBe('El identificador de la receta no es válido.');

    ruta.snapshot.paramMap = convertToParamMap({ id: '9' });
    recetas.obtener.mockReturnValue(throwError(() => new Error('caída')));
    const sinReceta = crearComponente();
    await sinReceta.enviar();
    expect(sinReceta.error(), 'receta').toBe('No se pudo cargar la receta para editarla.');
    expect(sinReceta.formularioBloqueado(), 'bloqueado sin receta').toBe(true);
    expect(recetas.editar).not.toHaveBeenCalled();

    recetas.obtener.mockReturnValue(of({ ...guardada, descripcion: 'Casera', pasos: [], ingredientes: [] }));
    const vacia = crearComponente();
    expect(vacia.descripcion(), 'descripción').toBe('Casera');
    expect(vacia.pasos().length, 'un paso vacío').toBe(1);
    expect(vacia.ingredientes(), 'un ingrediente vacío').toEqual([{ nombre: '', cantidad: '', unidad: 'g' }]);

    reiniciar();

    {
      const casos: [string, (c: CrearReceta) => void, string][] = [
        ['sin título', (c) => c.titulo.set(' '), 'Escribe un título de entre 1 y 200 caracteres.'],
        ['descripción larga', (c) => c.descripcion.set('x'.repeat(501)), 'La descripción no puede superar los 500 caracteres.'],
        ['raciones', (c) => c.raciones.set('0'), 'Las raciones deben ser un entero entre 1 y 100.'],
        ['tiempo', (c) => c.tiempo.set('1.5'), 'El tiempo debe ser un entero entre 0 y 10000 minutos.'],
        ['dificultad', (c) => c.dificultad.set('extrema'), 'Selecciona una dificultad válida.'],
        ['categorías', (c) => c.categoriasElegidas.set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), 'Selecciona como máximo 10 categorías.'],
        ['sin pasos', (c) => c.pasos.set([]), 'La receta debe tener entre 1 y 50 pasos.'],
        ['paso vacío', (c) => c.cambiarPaso(0, ''), 'El paso 1 debe tener entre 1 y 1000 caracteres.'],
        ['tiempo del paso', (c) => c.cambiarTiempoPaso(0, '0'), 'El tiempo del paso 1 debe estar entre 1 segundo y 1440 minutos, o quedar vacío.'],
        ['sin ingredientes', (c) => c.ingredientes.set([{ nombre: '', cantidad: '', unidad: 'g' }]), 'Añade al menos un ingrediente.'],
        ['nombre demasiado largo', (c) => c.cambiarIngrediente(1, 'nombre', 'x'.repeat(26)), 'Cada ingrediente debe tener un nombre de entre 1 y 25 caracteres.'],
        ['repetido', (c) => c.cambiarIngrediente(1, 'nombre', 'ARROZ'), 'El ingrediente «ARROZ» está repetido.'],
        ['cantidad', (c) => c.cambiarIngrediente(0, 'cantidad', '-1'), 'La cantidad de «arroz» no es válida.'],
        ['unidad', (c) => c.cambiarIngrediente(0, 'unidad', ''), 'Selecciona una unidad para «arroz».'],
      ];

      for (const [caso, romper, mensaje] of casos) {
        const componente = crearComponente();
        rellenar(componente);
        romper(componente);
        await componente.enviar();
        expect(componente.error(), caso).toBe(mensaje);
      }
      expect(recetas.crear).not.toHaveBeenCalled();

      recetas.crear.mockReturnValue(of({ id: 9 }));
      const componente = crearComponente();
      rellenar(componente);
      componente.alternarCategoria(1);
      componente.cambiarTiempoPaso(0, '1.5');
      await componente.enviar();

      expect(componente.categorias(), 'categorías cargadas').toEqual([postres]);
      expect(recetas.crear).toHaveBeenCalledWith({
        titulo: 'Arroz con leche', descripcion: '', raciones: 2, tiempo_preparacion_min: 30, dificultad: 'facil',
        categorias: [1],
        ingredientes: [{ nombre: 'arroz', cantidad: 200, unidad: 'g' }, { nombre: 'sal', cantidad: null, unidad: null }],
        pasos: [{ instruccion: 'Cocer el arroz', temporizador_segundos: 90 }],
      });
      expect(router.navigate).toHaveBeenCalledWith(['/recetas', 9]);
      expect(componente.enviando(), 'envío terminado').toBe(false);
    }

    reiniciar();

    {
      recetas.editar.mockReturnValue(of({ id: 9 }));
      const componente = crearEdicion();

      expect(componente.idEdicion, 'id').toBe(9);
      expect(componente.titulo(), 'título').toBe('Arroz');
      expect(componente.descripcion(), 'sin descripción').toBe('');
      expect(componente.categoriasElegidas(), 'categorías').toEqual([1]);
      expect(componente.pasos()[0].tiempoMinutos, 'paso con temporizador').toBe('2');
      expect(componente.pasos()[1].tiempoMinutos, 'paso sin temporizador').toBe('');
      expect(componente.imagenVisiblePaso(componente.pasos()[0]), 'imagen guardada').toMatch(/^\/img\/p1\.png\?v=\d+$/);
      expect(componente.ingredientes(), 'ingredientes').toEqual([
        { nombre: 'arroz', cantidad: '200', unidad: 'g' },
        { nombre: 'sal', cantidad: '', unidad: '' },
      ]);
      expect(componente.formularioBloqueado(), 'receta cargada').toBe(false);

      await componente.enviar();

      expect(recetas.editar).toHaveBeenCalledWith(9, expect.objectContaining({
        ingredientes: [{ nombre: 'arroz', cantidad: 200, unidad: 'g' }, { nombre: 'sal', cantidad: null, unidad: null }],
        pasos: [
          { id: 1, instruccion: 'Cocer', temporizador_segundos: 120 },
          { id: 2, instruccion: 'Servir', temporizador_segundos: null },
        ],
      }));
      expect(recetas.obtener, 'sin imágenes no vuelve a pedir la receta').toHaveBeenCalledOnce();
      expect(router.navigate).toHaveBeenCalledWith(['/recetas', 9]);
    }
  }, 15_000);

  it('valida y muestra las imágenes de la receta y de los pasos, y siempre deja un paso y un ingrediente y en edición sube y quita las imágenes de los pasos y, si los pasos guardados no coinciden, permite reintentar', async () => {
    {
      const componente = crearComponente();
      const gif = new File(['x'], 'plato.gif', { type: 'image/gif' });
      const grande = Object.defineProperty(new File(['x'], 'grande.png', { type: 'image/png' }), 'size', { value: 6 * 1024 * 1024 });

      componente.elegirImagen(evento());
      componente.elegirImagen(evento(gif));
      expect(componente.errorImagen(), 'formato').toBe('Selecciona una imagen JPG, PNG o WebP.');
      componente.elegirImagen(evento(grande));
      expect(componente.errorImagen(), 'tamaño').toBe('La imagen no puede superar los 5 MB.');
      componente.elegirImagen(evento(png));
      expect(componente.imagen(), 'imagen válida').toBe(png);
      expect(componente.vistaPrevia(), 'vista previa').toBe('blob:vista');
      componente.quitarImagen();
      expect(componente.imagen(), 'imagen quitada').toBeNull();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:vista');

      componente.anadirPaso();
      componente.elegirImagenPaso(1, evento());
      componente.elegirImagenPaso(1, evento(grande));
      expect(componente.pasos()[1].errorImagen, 'error del paso').toBe('La imagen no puede superar los 5 MB.');
      componente.elegirImagenPaso(1, evento(png));
      expect(componente.imagenVisiblePaso(componente.pasos()[1]), 'vista previa del paso').toBe('blob:vista');
      componente.quitarImagenPaso(1);
      expect(componente.imagenVisiblePaso(componente.pasos()[1]), 'paso sin imagen').toBeNull();
      componente.elegirImagenPaso(1, evento(png));
      componente.ngOnDestroy();
      expect(URL.revokeObjectURL, 'libera la vista previa del paso').toHaveBeenCalledTimes(3);

      componente.quitarPaso(1);
      componente.quitarPaso(0);
      expect(componente.pasos().length, 'queda un paso').toBe(1);
      componente.anadirIngrediente();
      componente.quitarIngrediente(1);
      componente.quitarIngrediente(0);
      expect(componente.ingredientes().length, 'queda un ingrediente').toBe(1);
      componente.alternarCategoria(1);
      componente.alternarCategoria(1);
      expect(componente.categoriasElegidas(), 'categoría desmarcada').toEqual([]);
    }

    reiniciar();

    {
      recetas.editar.mockReturnValue(of({ id: 9 }));
      recetas.subirImagen.mockReturnValue(of({}));
      recetas.subirImagenPaso.mockReturnValue(of({ paso: { imagen_url: '/img/p2.png' } }));
      recetas.quitarImagenPaso.mockReturnValue(of({}));
      const componente = crearEdicion();

      componente.elegirImagen(evento(png));
      componente.quitarImagenPaso(0);
      componente.elegirImagenPaso(1, evento(png));
      expect(componente.imagenVisiblePaso(componente.pasos()[0]), 'imagen marcada para quitar').toBeNull();

      recetas.obtener.mockReturnValue(of({ ...guardada, pasos: [guardada.pasos[0]] }));
      await componente.enviar();
      expect(componente.error(), 'pasos distintos').toContain('Los pasos guardados no coinciden con el formulario.');
      expect(componente.pendienteImagenes(), 'imágenes pendientes').toBe(true);

      recetas.obtener.mockReturnValue(of(guardada));
      await componente.enviar();

      expect(recetas.editar, 'el reintento no vuelve a guardar los datos').toHaveBeenCalledOnce();
      expect(recetas.subirImagen).toHaveBeenCalledWith(9, png);
      expect(recetas.quitarImagenPaso).toHaveBeenCalledWith(9, 1);
      expect(recetas.subirImagenPaso).toHaveBeenCalledWith(9, 2, png);
      expect(componente.pasos()[0].imagenOriginal, 'imagen quitada').toBeNull();
      expect(componente.pasos()[1].imagenOriginal, 'imagen subida').toMatch(/^\/img\/p2\.png\?v=\d+$/);
      expect(router.navigate).toHaveBeenCalledWith(['/recetas', 9]);
    }
  }, 15_000);

  it('si falla el guardado explica el motivo y, si solo fallan las imágenes, avisa de que los datos ya están guardados', async () => {
    const componente = crearComponente();
    rellenar(componente);
    const casos: [string, unknown, string][] = [
      ['sesión caducada', new HttpErrorResponse({ status: 401 }), 'La sesión ha caducado. Vuelve a iniciar sesión.'],
      ['mensaje del servidor', new HttpErrorResponse({ status: 400, error: { error: 'Título no válido' } }), 'Título no válido'],
      ['sin conexión', new HttpErrorResponse({ status: 0 }), 'No se pudo conectar con el servidor.'],
      ['error desconocido', 'caída', 'No se pudo guardar la receta. Inténtalo de nuevo.'],
    ];

    for (const [caso, error, mensaje] of casos) {
      recetas.crear.mockReturnValue(throwError(() => error));
      await componente.enviar();
      expect(componente.error(), caso).toBe(mensaje);
    }

    recetas.crear.mockReturnValue(of({ id: 9 }));
    recetas.subirImagen.mockReturnValue(throwError(() => new Error('Imagen rechazada.')));
    componente.elegirImagen(evento(png));
    await componente.enviar();
    expect(componente.error(), 'imagen').toBe(
      'Los datos de la receta están guardados. No se ha podido completar el guardado de las imágenes. ' +
      'Imagen rechazada. Puedes reintentar las operaciones pendientes.'
    );
    expect(componente.formularioBloqueado(), 'bloqueado hasta reintentar').toBe(true);

    recetas.subirImagen.mockReturnValue(of({}));
    router.navigate.mockResolvedValue(false);
    await componente.enviar();
    expect(componente.error(), 'navegación fallida').toContain('Puedes abrirla con «Ver receta guardada».');
    expect(recetas.crear, 'el reintento no vuelve a crear la receta').toHaveBeenCalledTimes(5);
  });
  describe('plantilla', () => {
    it('muestra el formulario en', () => {
      for (const [_caso, titulo, antes, preparar, textos] of [
        ['creación', 'Crear receta', (): void => undefined, (c: CrearReceta) => {
          c.vistaPrevia.set('blob:vista');
          c.errorImagen.set('Imagen demasiado grande');
          c.pendienteImagenes.set(true);
          c.error.set('Revisa el formulario');
          c.recetaCreadaId.set(9);
        }, ['Reintentar imágenes pendientes', 'Imagen demasiado grande', 'Revisa el formulario', 'Ver receta guardada']],
        ['edición', 'Editar receta', () => {
          ruta.snapshot.paramMap = convertToParamMap({ id: '9' });
          recetas.obtener.mockReturnValue(of(guardada));
        }, (c: CrearReceta) => {
          c.cambiarIngrediente(1, 'unidad', 'pizca');
          c.quitarImagenPaso(0);
        }, ['Paso 2', 'Guardar cambios', 'Postres', 'pizca', 'La imagen se quitará al guardar los cambios.', 'Cancelar']],
        ['sin sesión', 'Crear receta', () => localStorage.removeItem('token'), (): void => undefined, ['iniciar sesión']],
      ] as const) {
        reiniciar();

        antes();
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          providers: [
            provideRouter([]),
            provideHttpClient(),
            provideHttpClientTesting(),
            { provide: ActivatedRoute, useValue: ruta },
            { provide: RecetasService, useValue: recetas },
            { provide: CategoriasService, useValue: categorias },
          ],
        });
        const fixture = TestBed.createComponent(CrearReceta);
        fixture.detectChanges();
        preparar(fixture.componentInstance);
        fixture.detectChanges();

        const contenido = (fixture.nativeElement as HTMLElement).textContent;
        for (const texto of [titulo, ...textos]) {
          expect(contenido).toContain(texto);
        }
      }
    }, 15_000);
  });
});
