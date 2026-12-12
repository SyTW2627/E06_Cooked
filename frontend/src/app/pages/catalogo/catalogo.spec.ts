import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  Router,
  ParamMap,
  provideRouter,
} from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { Catalogo } from './catalogo';
import { RecetasService } from '../../services/recetas.service';
import { CategoriasService } from '../../services/categorias.service';

describe('Catalogo: recetas por autor', () => {
  let componente: Catalogo;

  const recetasSimuladas = {
    listar: vi.fn(),
  };

  const categoriasSimuladas = {
    listar: vi.fn(),
  };

  const routerSimulado = {
    navigate: vi.fn(),
  };

  let rutaSimulada: {
  queryParamMap: Observable<ParamMap>;
  };
  const prepararPrueba = () => {
    vi.resetAllMocks();

    rutaSimulada = {
      queryParamMap: of(convertToParamMap({
        autor_id: '4',
      })),
    };

    recetasSimuladas.listar.mockReturnValue(of({
      items: [],
      total: 0,
      pagina: 1,
      limite: 8,
    }));

    categoriasSimuladas.listar.mockReturnValue(of([]));
    routerSimulado.navigate.mockResolvedValue(true);

    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

    TestBed.configureTestingModule({
      providers: [
        { provide: ActivatedRoute, useValue: rutaSimulada },
        { provide: Router, useValue: routerSimulado },
        { provide: RecetasService, useValue: recetasSimuladas },
        { provide: CategoriasService, useValue: categoriasSimuladas },
      ],
    });

    componente = TestBed.runInInjectionContext(
      () => new Catalogo()
    );
  };
  beforeEach(prepararPrueba);

  const limpiarPrueba = () => {
    vi.restoreAllMocks();
  };
  afterEach(limpiarPrueba);

  function reiniciar() {
    limpiarPrueba();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    prepararPrueba();
  }

  it('lee el autor de la URL y realiza una sola consulta y consulta el catálogo general cuando no hay autor', () => {
    componente.ngOnInit();

    expect(recetasSimuladas.listar).toHaveBeenCalledTimes(1);
    expect(recetasSimuladas.listar).toHaveBeenCalledWith({
      q: '',
      categorias: [],
      tiempoMax: '',
      pagina: 1,
      autorId: 4,
    });

    expect(componente.cargando()).toBe(false);
    expect(componente.error()).toBe('');

    reiniciar();

    rutaSimulada.queryParamMap = of(convertToParamMap({}));

    componente.ngOnInit();

    expect(recetasSimuladas.listar).toHaveBeenCalledWith(
      expect.objectContaining({
        autorId: undefined,
      })
    );
  }, 15_000);

  it('rechaza el autor inválido "" sin consultar recetas', () => {
    for (const autor of ['abc', '0', '-1', '1.5', '9007199254740992']) {
      reiniciar();

      rutaSimulada.queryParamMap = of(convertToParamMap({
        autor_id: autor,
      }));

      componente.ngOnInit();

      expect(recetasSimuladas.listar).not.toHaveBeenCalled();
      expect(componente.recetas()).toEqual([]);
      expect(componente.total()).toBe(0);
      expect(componente.cargando()).toBe(false);
      expect(componente.error())
        .toBe('El identificador del autor no es válido.');
    }
  }, 15_000);

  it('busca combinando los parámetros y reiniciando la página, cambia de página combinando los parámetros existentes, limpia los demás filtros conservando el autor y muestra un error y termina la carga si falla el servicio', () => {
    componente.ngOnInit();

    componente.buscar('  pasta  ');

    expect(routerSimulado.navigate).toHaveBeenCalledWith([], {
      relativeTo: rutaSimulada,
      queryParams: {
        q: 'pasta',
        pagina: null,
      },
      queryParamsHandling: 'merge',
    });

    reiniciar();

    componente.ngOnInit();

    componente.irAPagina(2);

    expect(routerSimulado.navigate).toHaveBeenCalledWith([], {
      relativeTo: rutaSimulada,
      queryParams: {
        pagina: 2,
      },
      queryParamsHandling: 'merge',
    });

    reiniciar();

    rutaSimulada.queryParamMap = of(convertToParamMap({
      autor_id: '4',
      q: 'pasta',
      categoria: ['2'],
      tiempo_max: '30',
      pagina: '2',
    }));

    componente.ngOnInit();
    componente.limpiar();

    expect(routerSimulado.navigate).toHaveBeenCalledWith([], {
      relativeTo: rutaSimulada,
      queryParams: {
        autor_id: 4,
      },
    });

    reiniciar();

    recetasSimuladas.listar.mockReturnValue(
      throwError(() => new Error('Fallo simulado'))
    );

    componente.ngOnInit();

    expect(componente.error()).toBe('No se pudo cargar el catálogo');
    expect(componente.cargando()).toBe(false);
  }, 15_000);

  it('pasa a la consulta la búsqueda, las categorías, el tiempo y la página de la URL, muestra las recetas y el total que devuelve el servicio y resume los filtros de la URL y enseña las dos páginas a cada lado de la actual', () => {
    rutaSimulada.queryParamMap = of(convertToParamMap({
      q: 'pasta',
      categoria: ['2', '5'],
      tiempo_max: '30',
      pagina: '2',
    }));

    componente.ngOnInit();

    expect(recetasSimuladas.listar).toHaveBeenCalledWith(
      expect.objectContaining({
        q: 'pasta',
        categorias: [2, 5],
        tiempoMax: '30',
        pagina: 2,
      })
    );

    reiniciar();

    {
      const items = [{ id: 1, titulo: 'Pasta al pesto' }];
      recetasSimuladas.listar.mockReturnValue(of({ items, total: 9, pagina: 1, limite: 8 }));

      componente.ngOnInit();

      expect(componente.recetas()).toEqual(items);
      expect(componente.total()).toBe(9);
    }

    reiniciar();

    rutaSimulada.queryParamMap = of(convertToParamMap({
      q: 'pasta',
      categoria: ['2', 'x'],
      tiempo_max: '30',
      pagina: '5',
    }));
    categoriasSimuladas.listar.mockReturnValue(of([{ id: 2, nombre: 'Pasta' }]));
    recetasSimuladas.listar.mockReturnValue(of({ items: [{ id: 1 }], total: 80, pagina: 5, limite: 8 }));

    componente.ngOnInit();

    expect(componente.filtros()).toMatchObject({ q: 'pasta', categorias: [2], tiempoMax: '30', pagina: 5 });
    expect(componente.totalPaginas()).toBe(10);
    expect(componente.numerosDePagina()).toEqual([3, 4, 5, 6, 7]);
    expect(componente.hayFiltros()).toBe(true);
    expect(componente.textoTiempo()).toBe('Hasta 30 min');
    expect(componente.nombreCategoria(2)).toBe('Pasta');
    expect(componente.nombreCategoria(9)).toBe('Categoría');

    componente.filtros.set({ q: '', categorias: [], tiempoMax: '20', pagina: 1 });
    expect(componente.textoTiempo()).toBe('Hasta 20 min');
    expect(componente.numerosDePagina()).toEqual([1, 2, 3]);

    componente.filtros.set({ q: '', categorias: [], tiempoMax: '', pagina: 1 });
    expect(componente.hayFiltros()).toBe(false);
  }, 15_000);

  it('cambiar el tiempo o alternar una categoría navega conservando el resto y vuelve a la primera página y si fallan las categorías las deja vacías, y si la página pedida pasa de la última salta a la última', () => {
    rutaSimulada.queryParamMap = of(convertToParamMap({ categoria: '2' }));
    componente.ngOnInit();

    componente.cambiarTiempo('45');
    componente.cambiarTiempo('');
    componente.alternarCategoria(3);
    componente.alternarCategoria(2);

    const navegacion = (cambios: object) => [[], {
      relativeTo: rutaSimulada,
      queryParams: cambios,
      queryParamsHandling: 'merge',
    }];
    expect(routerSimulado.navigate.mock.calls).toEqual([
      navegacion({ tiempo_max: '45', pagina: null }),
      navegacion({ tiempo_max: null, pagina: null }),
      navegacion({ categoria: [2, 3], pagina: null }),
      navegacion({ categoria: null, pagina: null }),
    ]);

    reiniciar();

    rutaSimulada.queryParamMap = of(convertToParamMap({ pagina: '9' }));
    categoriasSimuladas.listar.mockReturnValue(throwError(() => new Error('Fallo simulado')));
    recetasSimuladas.listar.mockReturnValue(of({ items: [], total: 20, pagina: 9, limite: 8 }));

    componente.ngOnInit();

    expect(componente.categorias()).toEqual([]);
    expect(routerSimulado.navigate).toHaveBeenCalledExactlyOnceWith([], {
      relativeTo: rutaSimulada,
      queryParams: { pagina: 3 },
      queryParamsHandling: 'merge',
    });
    expect(window.scrollTo).toHaveBeenCalled();
    expect(componente.cargando()).toBe(true);
  }, 15_000);
  describe('plantilla', () => {
    const receta = {
      id: 1, titulo: 'Paella', imagen_url: '/p.webp', tiempo_preparacion_min: 45,
      dificultad: 'media', valoracion_media: 4.25, num_resenas: 3,
    } as const;

    it('muestra el catálogo', () => {
      for (const [_caso, preparar, textos] of [
        ['con recetas y filtros', (c: Catalogo) => {
          c.categorias.set([{ id: 2, nombre: 'Arroces' }]);
          c.filtros.set({ q: 'arroz', categorias: [2], tiempoMax: '30', pagina: 1 });
          c.recetas.set([receta, { ...receta, id: 2, titulo: 'Risotto', imagen_url: null, num_resenas: 0 }]);
          c.total.set(20);
          c.totalPaginas.set(3);
        }, ['Búsqueda: «arroz»', 'Arroces', 'Hasta 30 min', '20 recetas', 'Paella', 'Risotto', '★ 4.3']],
        ['vacío', (c: Catalogo) => c.recetas.set([]), ['No hay recetas que coincidan con tu búsqueda.']],
      ] as const) {
        reiniciar();

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          providers: [
            provideRouter([]),
            provideHttpClient(),
            provideHttpClientTesting(),
            { provide: ActivatedRoute, useValue: rutaSimulada },
            { provide: RecetasService, useValue: recetasSimuladas },
            { provide: CategoriasService, useValue: categoriasSimuladas },
          ],
        });
        const fixture = TestBed.createComponent(Catalogo);
        fixture.detectChanges();
        preparar(fixture.componentInstance);
        fixture.detectChanges();

        const contenido = (fixture.nativeElement as HTMLElement).textContent;
        for (const texto of textos) {
          expect(contenido).toContain(texto);
        }
      }
    }, 15_000);
  });
});