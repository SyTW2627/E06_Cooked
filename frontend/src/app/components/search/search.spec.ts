import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Search } from './search';
import { RecetasService } from '../../services/recetas.service';

describe('Search', () => {
  const recetas = { listar: vi.fn() };
  const router = { navigate: vi.fn() };

  const pagina = (total: number, ids: number[] = []) => ({
    items: ids.map((id) => ({ id })),
    total,
  });

  const eventoConTexto = (value: string) =>
    ({ target: { value } }) as unknown as Event;

  function crear(): Search {
    TestBed.configureTestingModule({
      providers: [
        { provide: RecetasService, useValue: recetas },
        { provide: Router, useValue: router },
      ],
    });
    return TestBed.runInInjectionContext(() => new Search());
  }

  const preparar = () => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    recetas.listar.mockReturnValue(of(pagina(0)));
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  describe('estado inicial', () => {
    it('empieza sin texto, sin buscar y sin error', () => {
      const componente = crear();

      expect(componente.searchText).toBe('');
      expect(componente.buscando()).toBe(false);
      expect(componente.errorBusqueda()).toBe('');
    });
  });

  describe('onInput', () => {
    it('guarda el texto escrito en el campo, lee el valor de un input real y sustituye el texto anterior', () => {
      {
        const componente = crear();

        componente.onInput(eventoConTexto('gazpacho'));

        expect(componente.searchText).toBe('gazpacho');
      }

      reiniciar();

      {
        const componente = crear();
        const input = document.createElement('input');
        input.addEventListener('input', (evento) => componente.onInput(evento));

        input.value = 'tortilla';
        input.dispatchEvent(new Event('input'));

        expect(componente.searchText).toBe('tortilla');
      }

      reiniciar();

      {
        const componente = crear();

        componente.onInput(eventoConTexto('gaz'));
        componente.onInput(eventoConTexto('gazpacho'));

        expect(componente.searchText).toBe('gazpacho');
      }
    }, 15_000);
  });

  describe('search', () => {
    it('no busca con el texto «»', () => {
      for (const texto of ['', '   ', '\t\n']) {
        reiniciar();

        const componente = crear();
        componente.searchText = texto;

        componente.search();

        expect(recetas.listar).not.toHaveBeenCalled();
        expect(componente.buscando()).toBe(false);
      }
    }, 15_000);

    it('busca con el texto sin espacios sobrantes y funciona de principio a fin tras escribir en el campo', () => {
      {
        const componente = crear();
        componente.searchText = '  gazpacho  ';

        componente.search();

        expect(recetas.listar).toHaveBeenCalledExactlyOnceWith({
          q: 'gazpacho',
          categorias: [],
          tiempoMax: '',
          pagina: 1,
        });
      }

      reiniciar();

      {
        recetas.listar.mockReturnValue(of(pagina(1, [31])));
        const componente = crear();

        componente.onInput(eventoConTexto(' gazpacho '));
        componente.search();

        expect(router.navigate).toHaveBeenCalledExactlyOnceWith(['/recetas', 31]);
      }
    }, 15_000);
  });

  describe('buscar', () => {
    it('queda buscando mientras espera la respuesta, limpia el error anterior al empezar, sin resultados muestra el aviso y no navega, con un único resultado va directamente a su receta y con varios resultados va al catálogo con la búsqueda', () => {
      {
        recetas.listar.mockReturnValue(NEVER);
        const componente = crear();

        componente.buscar('gazpacho');

        expect(componente.buscando()).toBe(true);
      }

      reiniciar();

      {
        recetas.listar.mockReturnValue(NEVER);
        const componente = crear();
        componente.errorBusqueda.set('error anterior');

        componente.buscar('gazpacho');

        expect(componente.errorBusqueda()).toBe('');
      }

      reiniciar();

      {
        recetas.listar.mockReturnValue(of(pagina(0)));
        const componente = crear();

        componente.buscar('xyz');

        expect(componente.errorBusqueda()).toBe('No se encontraron recetas con ese nombre.');
        expect(componente.buscando()).toBe(false);
        expect(router.navigate).not.toHaveBeenCalled();
      }

      reiniciar();

      {
        recetas.listar.mockReturnValue(of(pagina(1, [31])));
        const componente = crear();

        componente.buscar('gazpacho');

        expect(router.navigate).toHaveBeenCalledExactlyOnceWith(['/recetas', 31]);
        expect(componente.errorBusqueda()).toBe('');
        expect(componente.buscando()).toBe(false);
      }

      reiniciar();

      {
        recetas.listar.mockReturnValue(of(pagina(5, [1, 2, 3])));
        const componente = crear();

        componente.buscar('tortilla');

        expect(router.navigate).toHaveBeenCalledExactlyOnceWith(['/recetas'], {
          queryParams: { q: 'tortilla' },
        });
        expect(componente.errorBusqueda()).toBe('');
        expect(componente.buscando()).toBe(false);
      }
    }, 15_000);

    it('usa el total y no el número de items de la página para decidir, si falla la petición muestra el error y no navega y una búsqueda correcta borra el error de la anterior', () => {
      {
        recetas.listar.mockReturnValue(of(pagina(20, [7])));
        const componente = crear();

        componente.buscar('arroz');

        expect(router.navigate).toHaveBeenCalledWith(['/recetas'], {
          queryParams: { q: 'arroz' },
        });
      }

      reiniciar();

      {
        recetas.listar.mockReturnValue(throwError(() => new Error('500')));
        const componente = crear();

        componente.buscar('gazpacho');

        expect(componente.errorBusqueda()).toBe('No se pudo realizar la búsqueda.');
        expect(componente.buscando()).toBe(false);
        expect(router.navigate).not.toHaveBeenCalled();
      }

      reiniciar();

      {
        recetas.listar.mockReturnValue(throwError(() => new Error('500')));
        const componente = crear();
        componente.buscar('gazpacho');
        expect(componente.errorBusqueda()).not.toBe('');

        recetas.listar.mockReturnValue(of(pagina(3, [1, 2, 3])));
        componente.buscar('gazpacho');

        expect(componente.errorBusqueda()).toBe('');
      }
    }, 15_000);
  });
});