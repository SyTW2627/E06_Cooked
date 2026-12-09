import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Params, Router, convertToParamMap } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Catalogo } from './catalogo';
import { Categoria } from '../../models/catalogo';
import { CategoriasService } from '../../services/categorias.service';
import { RecetasService } from '../../services/recetas.service';

describe('Catalogo: filtros y paginación', () => {
  const recetas = { listar: vi.fn() };
  const categorias = { listar: vi.fn() };
  const router = { navigate: vi.fn() };
  const ruta = { queryParamMap: of(convertToParamMap({})) };

  function crear(params: Params, listaCategorias: Observable<Categoria[]> = of([{ id: 2, nombre: 'Pasta' }])) {
    ruta.queryParamMap = of(convertToParamMap(params));
    categorias.listar.mockReturnValue(listaCategorias);
    TestBed.configureTestingModule({
      providers: [
        { provide: ActivatedRoute, useValue: ruta },
        { provide: Router, useValue: router },
        { provide: RecetasService, useValue: recetas },
        { provide: CategoriasService, useValue: categorias },
      ],
    });
    const componente = TestBed.runInInjectionContext(() => new Catalogo());
    componente.ngOnInit();
    return componente;
  }

  const navegacion = (cambios: Params) => [[], { relativeTo: ruta, queryParams: cambios, queryParamsHandling: 'merge' }];

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    router.navigate.mockResolvedValue(true);
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    recetas.listar.mockReturnValue(of({ items: [{ id: 1 }], total: 80, pagina: 5, limite: 8 }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lee los filtros de la URL, los resume y enseña las dos páginas a cada lado de la actual', () => {
    const componente = crear({ q: 'pasta', categoria: ['2', 'x'], tiempo_max: '30', pagina: '5' });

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
  });

  it('cambiar el tiempo o alternar una categoría navega conservando el resto y vuelve a la primera página', () => {
    const componente = crear({ categoria: '2' });

    componente.cambiarTiempo('45');
    componente.cambiarTiempo('');
    componente.alternarCategoria(3);
    componente.alternarCategoria(2);

    expect(router.navigate.mock.calls).toEqual([
      navegacion({ tiempo_max: '45', pagina: null }),
      navegacion({ tiempo_max: null, pagina: null }),
      navegacion({ categoria: [2, 3], pagina: null }),
      navegacion({ categoria: null, pagina: null }),
    ]);
  });

  it('si fallan las categorías las deja vacías, y si la página pedida pasa de la última salta a la última', () => {
    recetas.listar.mockReturnValue(of({ items: [], total: 20, pagina: 9, limite: 8 }));

    const componente = crear({ pagina: '9' }, throwError(() => new Error('caída')));

    expect(componente.categorias()).toEqual([]);
    expect(router.navigate).toHaveBeenCalledExactlyOnceWith(...navegacion({ pagina: 3 }));
    expect(window.scrollTo).toHaveBeenCalled();
    expect(componente.cargando()).toBe(true);
  });
});
