import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  Router,
  ParamMap,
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
import { Catalogo } from '../../app/pages/catalogo/catalogo';
import { RecetasService } from '../../app/services/recetas.service';
import { CategoriasService } from '../../app/services/categorias.service';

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
  beforeEach(() => {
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
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lee el autor de la URL y realiza una sola consulta', () => {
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
  });

  it('consulta el catálogo general cuando no hay autor', () => {
    rutaSimulada.queryParamMap = of(convertToParamMap({}));

    componente.ngOnInit();

    expect(recetasSimuladas.listar).toHaveBeenCalledWith(
      expect.objectContaining({
        autorId: undefined,
      })
    );
  });

  it.each(['abc', '0', '-1', '1.5', '9007199254740992'])(
    'rechaza el autor inválido "%s" sin consultar recetas',
    autor => {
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
  );

  it('busca combinando los parámetros y reiniciando la página', () => {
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
  });

  it('cambia de página combinando los parámetros existentes', () => {
    componente.ngOnInit();

    componente.irAPagina(2);

    expect(routerSimulado.navigate).toHaveBeenCalledWith([], {
      relativeTo: rutaSimulada,
      queryParams: {
        pagina: 2,
      },
      queryParamsHandling: 'merge',
    });
  });

  it('limpia los demás filtros conservando el autor', () => {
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
  });

  it('muestra un error y termina la carga si falla el servicio', () => {
    recetasSimuladas.listar.mockReturnValue(
      throwError(() => new Error('Fallo simulado'))
    );

    componente.ngOnInit();

    expect(componente.error()).toBe('No se pudo cargar el catálogo');
    expect(componente.cargando()).toBe(false);
  });

  it('pasa a la consulta la búsqueda, las categorías, el tiempo y la página de la URL', () => {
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
  });

  it('muestra las recetas y el total que devuelve el servicio', () => {
    const items = [{ id: 1, titulo: 'Pasta al pesto' }];
    recetasSimuladas.listar.mockReturnValue(of({ items, total: 9, pagina: 1, limite: 8 }));

    componente.ngOnInit();

    expect(componente.recetas()).toEqual(items);
    expect(componente.total()).toBe(9);
  });
});