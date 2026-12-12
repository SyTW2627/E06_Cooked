import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecetaResumen } from '../../models/catalogo';
import { RecetasService } from '../../services/recetas.service';
import { SelectorReceta } from './selector-receta';

function crearReceta(id: number): RecetaResumen {
  return { id, titulo: `Receta ${id}` } as unknown as RecetaResumen;
}

describe('SelectorReceta', () => {
  const recetasService = { listar: vi.fn() };

  function crearComponente() {
    const fixture = TestBed.createComponent(SelectorReceta);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  const preparar = () => {
    vi.resetAllMocks();
    recetasService.listar.mockReturnValue(of({ items: [crearReceta(1), crearReceta(2)] }));

    TestBed.configureTestingModule({
      providers: [{ provide: RecetasService, useValue: recetasService }],
    });
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  it('al iniciar busca sin texto y carga las recetas, está cargando mientras el servicio no responde y buscar quita los espacios del texto antes de consultar', () => {
    {
      const componente = crearComponente();

      expect(recetasService.listar).toHaveBeenCalledExactlyOnceWith({
        q: '',
        categorias: [],
        tiempoMax: '',
        pagina: 1,
      });
      expect(componente.recetas()).toEqual([crearReceta(1), crearReceta(2)]);
      expect(componente.cargando()).toBe(false);
      expect(componente.error()).toBe('');
    }

    reiniciar();

    {
      const respuesta = new Subject<{ items: RecetaResumen[] }>();
      recetasService.listar.mockReturnValue(respuesta);

      const componente = crearComponente();

      expect(componente.cargando()).toBe(true);
      expect(componente.recetas()).toEqual([]);

      respuesta.next({ items: [crearReceta(3)] });

      expect(componente.cargando()).toBe(false);
      expect(componente.recetas()).toEqual([crearReceta(3)]);
    }

    reiniciar();

    {
      const componente = crearComponente();
      recetasService.listar.mockClear();

      componente.buscar('  tortilla  ');

      expect(recetasService.listar).toHaveBeenCalledExactlyOnceWith({
        q: 'tortilla',
        categorias: [],
        tiempoMax: '',
        pagina: 1,
      });
    }
  }, 15_000);

  it('buscar sustituye las recetas anteriores por las nuevas, muestra un error y deja de cargar si falla el servicio y buscar limpia el error de una búsqueda anterior', () => {
    {
      const componente = crearComponente();
      recetasService.listar.mockReturnValue(of({ items: [crearReceta(9)] }));

      componente.buscar('paella');

      expect(componente.recetas()).toEqual([crearReceta(9)]);
    }

    reiniciar();

    {
      recetasService.listar.mockReturnValue(throwError(() => new Error('Servidor caído')));

      const componente = crearComponente();

      expect(componente.error()).toBe('No se pudieron cargar las recetas');
      expect(componente.cargando()).toBe(false);
      expect(componente.recetas()).toEqual([]);
    }

    reiniciar();

    {
      recetasService.listar.mockReturnValue(throwError(() => new Error('Servidor caído')));
      const componente = crearComponente();
      expect(componente.error()).not.toBe('');

      recetasService.listar.mockReturnValue(of({ items: [crearReceta(1)] }));
      componente.buscar('');

      expect(componente.error()).toBe('');
      expect(componente.recetas()).toEqual([crearReceta(1)]);
    }
  }, 15_000);

  it('elegir emite la receta por recetaElegida', () => {
    const componente = crearComponente();
    const emitir = vi.spyOn(componente.recetaElegida, 'emit');
    const receta = crearReceta(2);

    componente.elegir(receta);

    expect(emitir).toHaveBeenCalledExactlyOnceWith(receta);
  }, 15_000);
});