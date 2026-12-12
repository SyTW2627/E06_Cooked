import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Recomiendame } from './recomiendame';
import { RecomendacionesService } from '../../services/recomendaciones.services';
import { PreferenciasService } from '../../services/preferencias.services';
import { CategoriasService } from '../../services/categorias.service';
import { RecetasService } from '../../services/recetas.service';
import { AuthService } from '../../services/auth.service';

describe('Recomiendame: filtros nutricionales', () => {
  const recomendaciones = { obtener: vi.fn() };
  const preferencias = { obtener: vi.fn() };
  const categorias = { listar: vi.fn() };
  const auth = { sesionActiva: vi.fn() };

  const preparar = () => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: RecomendacionesService, useValue: recomendaciones },
        { provide: PreferenciasService, useValue: preferencias },
        { provide: CategoriasService, useValue: categorias },
        { provide: RecetasService, useValue: { listar: vi.fn() } },
        { provide: AuthService, useValue: auth },
      ],
    });
    // Sin categorías favoritas: solo se pide la fila principal.
    preferencias.obtener.mockReturnValue(of({ categorias_favoritas: [], ingredientes_excluidos: [] }));
    categorias.listar.mockReturnValue(of([]));
    recomendaciones.obtener.mockReturnValue(of([]));
    auth.sesionActiva.mockReturnValue(false);
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  function crear() {
    const fixture = TestBed.createComponent(Recomiendame);
    fixture.detectChanges();
    return fixture;
  }

  type Fixture = ReturnType<typeof crear>;
  const main = (f: Fixture) => (f.nativeElement as HTMLElement).querySelector('main')!;
  const campo = (f: Fixture) => main(f).querySelector<HTMLInputElement>('#kcal-max')!;
  const estado = (f: Fixture) => main(f).querySelector('.kcal__estado')!.textContent!.trim();
  const ultimaLlamada = () => recomendaciones.obtener.mock.calls.at(-1)![0];

  function boton(f: Fixture, texto: string): HTMLButtonElement {
    return [...main(f).querySelectorAll('button')].find((b) => b.textContent!.trim() === texto)!;
  }

  function pulsar(f: Fixture, texto: string): void {
    boton(f, texto).click();
    f.detectChanges();
  }

  function escribir(f: Fixture, texto: string): void {
    campo(f).value = texto;
    campo(f).dispatchEvent(new Event('input'));
    f.detectChanges();
  }

  function pulsarEnter(f: Fixture): void {
    campo(f).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    f.detectChanges();
  }

  describe('interruptores', () => {
    it('"Alta en proteína (≥ 20 g)" pide las recomendaciones con proteinasMin 20 y queda marcado y se combinan entre sí y se desactivan al pulsarlos de nuevo', () => {
      {
        const f = crear();

        pulsar(f, 'Alta en proteína (≥ 20 g)');

        expect(ultimaLlamada()).toEqual({ limite: 6, proteinasMin: 20 });
        expect(boton(f, 'Alta en proteína (≥ 20 g)').getAttribute('aria-pressed')).toBe('true');
      }

      reiniciar();

      {
        const f = crear();

        pulsar(f, 'Alta en proteína (≥ 20 g)');
        pulsar(f, 'Baja en grasas (≤ 15 g)');
        expect(ultimaLlamada()).toEqual({ limite: 6, proteinasMin: 20, grasasMax: 15 });

        pulsar(f, 'Alta en proteína (≥ 20 g)');
        expect(ultimaLlamada()).toEqual({ limite: 6, grasasMax: 15 });
        expect(boton(f, 'Alta en proteína (≥ 20 g)').getAttribute('aria-pressed')).toBe('false');
      }
    }, 15_000);
  });

  describe('calorías máximas', () => {
    it('el campo aplica con y no mientras se escribe', () => {
      for (const forma of ['Enter', 'Aplicar']) {
        reiniciar();

        const f = crear();
        const llamadas = recomendaciones.obtener.mock.calls.length;

        escribir(f, '450');
        expect(recomendaciones.obtener).toHaveBeenCalledTimes(llamadas);
        expect(estado(f)).toContain('Sin límite');

        if (forma === 'Enter') pulsarEnter(f);
        else pulsar(f, 'Aplicar');

        expect(ultimaLlamada()).toEqual({ limite: 6, kcalMax: 450 });
        expect(estado(f)).toContain('Hasta 450 kcal por ración');
      }
    }, 15_000);

    it('el valor no válido muestra el error y no cambia el filtro (parte 1 de 2)', () => {
      for (const valor of [
        '',
        '12.5',
        '40',
      ]) {
        reiniciar();

        const f = crear();
        pulsar(f, '≤ 300 kcal');
        const llamadas = recomendaciones.obtener.mock.calls.length;

        escribir(f, valor);
        pulsarEnter(f);

        const error = main(f).querySelector('#kcal-error');
        expect(error?.textContent).toContain('Introduce un número entero entre 50 y 2000');
        expect(campo(f).getAttribute('aria-describedby')).toBe('kcal-error');
        expect(recomendaciones.obtener).toHaveBeenCalledTimes(llamadas);
        expect(estado(f)).toContain('Hasta 300 kcal por ración');
      }
    }, 15_000);

    it('el valor no válido muestra el error y no cambia el filtro (parte 2 de 2)', () => {
      for (const valor of [
        '2001',
        'texto',
      ]) {
        reiniciar();

        const f = crear();
        pulsar(f, '≤ 300 kcal');
        const llamadas = recomendaciones.obtener.mock.calls.length;

        escribir(f, valor);
        pulsarEnter(f);

        const error = main(f).querySelector('#kcal-error');
        expect(error?.textContent).toContain('Introduce un número entero entre 50 y 2000');
        expect(campo(f).getAttribute('aria-describedby')).toBe('kcal-error');
        expect(recomendaciones.obtener).toHaveBeenCalledTimes(llamadas);
        expect(estado(f)).toContain('Hasta 300 kcal por ración');
      }
    }, 15_000);

    it('una cantidad rápida rellena el campo, aplica y queda marcada solo ella, un valor escrito marca su cantidad rápida solo si coincide y pulsar de nuevo la cantidad aplicada la quita', () => {
      {
        const f = crear();

        pulsar(f, '≤ 300 kcal');

        expect(campo(f).value).toBe('300');
        expect(ultimaLlamada()).toEqual({ limite: 6, kcalMax: 300 });
        expect(boton(f, '≤ 300 kcal').getAttribute('aria-pressed')).toBe('true');
        expect(boton(f, '≤ 400 kcal').getAttribute('aria-pressed')).toBe('false');
      }

      reiniciar();

      {
        const f = crear();

        escribir(f, '300');
        pulsarEnter(f);
        expect(boton(f, '≤ 300 kcal').getAttribute('aria-pressed')).toBe('true');

        escribir(f, '350');
        pulsarEnter(f);
        const marcadas = [...main(f).querySelectorAll('.kcal [aria-pressed="true"]')];
        expect(marcadas).toEqual([]);
      }

      reiniciar();

      {
        const f = crear();

        pulsar(f, '≤ 300 kcal');
        pulsar(f, '≤ 300 kcal');

        expect(campo(f).value).toBe('');
        expect(ultimaLlamada()).toEqual({ limite: 6 });
        expect(boton(f, '≤ 300 kcal').getAttribute('aria-pressed')).toBe('false');
        expect(estado(f)).toContain('Sin límite');
      }
    }, 15_000);

    it('con "Recetas ligeras" (400) y kcal aplicadas envía kcal_max', () => {
      for (const [aplicadas, esperado] of [
        [300, 300],
        [600, 400],
      ]) {
        reiniciar();

        const f = crear();

        pulsar(f, 'Recetas ligeras');
        escribir(f, String(aplicadas));
        pulsar(f, 'Aplicar');

        expect(ultimaLlamada()).toEqual({ limite: 6, kcalMax: esperado });
      }
    }, 15_000);

    it('"Quitar" vacía el campo y vuelve a "Sin límite"', () => {
      const f = crear();
      escribir(f, '450');
      pulsarEnter(f);

      pulsar(f, 'Quitar');

      expect(campo(f).value).toBe('');
      expect(estado(f)).toContain('Sin límite');
      expect(ultimaLlamada()).toEqual({ limite: 6 });
    }, 15_000);
  });

  describe('chips de dificultad y valoración', () => {
    const receta = (id: number, dificultad: string, valoracion = 4) => ({
      recetaId: id,
      dificultad,
      valoracion_media: valoracion,
    });

    const ids = (f: Fixture) => f.componentInstance.recomendaciones().map((r) => r.recetaId);

    const mezcla = [
      receta(1, 'facil'),
      receta(2, 'media'),
      receta(3, 'dificil'),
      receta(4, 'facil'),
      receta(5, 'media'),
      receta(6, 'dificil'),
    ];

    it('«» deja solo las recetas de esa dificultad', () => {
      for (const [texto, esperados] of [
        ['Recetas fáciles', [1, 4]],
        ['Recetas de dificultad media', [2, 5]],
        ['Recetas difíciles', [3, 6]],
      ] satisfies [string, number[]][]) {
        reiniciar();

        const f = crear();
        recomendaciones.obtener.mockReturnValue(of(mezcla));

        pulsar(f, texto);

        expect(ids(f)).toEqual(esperados);
      }
    }, 15_000);

    it('«Recetas mejor valoradas» deja las de 4 o más', () => {
      const f = crear();
      recomendaciones.obtener.mockReturnValue(
        of([receta(1, 'facil', 3.9), receta(2, 'facil', 4), receta(3, 'facil', 4.8)])
      );

      pulsar(f, 'Recetas mejor valoradas');

      expect(ids(f)).toEqual([2, 3]);
    }, 15_000);

    it('«» pide 50 al servidor para poder filtrar en el navegador (parte 1 de 2)', () => {
      for (const texto of [
        'Recetas fáciles',
        'Recetas de dificultad media',
      ]) {
        reiniciar();

        const f = crear();

        pulsar(f, texto);

        expect(ultimaLlamada()).toEqual({ limite: 50 });
      }
    }, 15_000);

    it('«» pide 50 al servidor para poder filtrar en el navegador (parte 2 de 2)', () => {
      for (const texto of [
        'Recetas difíciles',
        'Recetas mejor valoradas',
      ]) {
        reiniciar();

        const f = crear();

        pulsar(f, texto);

        expect(ultimaLlamada()).toEqual({ limite: 50 });
      }
    }, 15_000);

    it('muestra como máximo 6 recetas aunque haya más que cumplan, si ninguna cumple el filtro muestra el mensaje de lista vacía y pulsar de nuevo el chip lo quita y vuelve a mostrar todas', () => {
      {
        const f = crear();
        const diez = Array.from({ length: 10 }, (_, i) => receta(i + 1, 'facil'));
        recomendaciones.obtener.mockReturnValue(of(diez));

        pulsar(f, 'Recetas fáciles');

        expect(ids(f)).toEqual([1, 2, 3, 4, 5, 6]);
      }

      reiniciar();

      {
        const f = crear();
        recomendaciones.obtener.mockReturnValue(of([receta(1, 'dificil'), receta(2, 'media')]));

        pulsar(f, 'Recetas fáciles');

        expect(ids(f)).toEqual([]);
        expect(main(f).textContent).toContain('No hemos encontrado recetas con este filtro. Prueba con otro.');
      }

      reiniciar();

      {
        const f = crear();
        recomendaciones.obtener.mockReturnValue(of(mezcla));

        pulsar(f, 'Recetas fáciles');
        pulsar(f, 'Recetas fáciles');

        expect(ultimaLlamada()).toEqual({ limite: 6 });
        expect(ids(f)).toEqual([1, 2, 3, 4, 5, 6]);
      }
    }, 15_000);
  });

  it('con lista vacía muestra el mensaje de siempre', () => {
    const f = crear();

    pulsar(f, 'Alta en proteína (≥ 20 g)');

    expect(main(f).textContent).toContain('No hemos encontrado recetas con este filtro. Prueba con otro.');
  }, 15_000);

  describe('navegación e imágenes', () => {
    it('onVerReceta navega al detalle de la receta, onImagenError sustituye una imagen rota por la imagen por defecto y onImagenError no vuelve a cambiar la imagen por defecto si también falla', () => {
      {
        const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        const componente = crear().componentInstance;

        componente.onVerReceta(31);

        expect(navegar).toHaveBeenCalledExactlyOnceWith(['/recetas', 31]);
      }

      reiniciar();

      {
        const componente = crear().componentInstance;
        const destino = { src: 'http://localhost/img/rota.jpg' };

        componente.onImagenError({ target: destino } as unknown as Event);

        expect(destino.src).toBe('/images/receta-sin-imagen.jpg');
      }

      reiniciar();

      {
        const componente = crear().componentInstance;
        const original = 'http://localhost/images/receta-sin-imagen.jpg';
        const destino = { src: original };

        componente.onImagenError({ target: destino } as unknown as Event);

        expect(destino.src).toBe(original);
      }
    }, 15_000);
  });

  describe('errores de carga', () => {
    const receta = (id: number) => ({ recetaId: id, dificultad: 'facil', valoracion_media: 4 });

    it('si fallan las preferencias carga igualmente las recomendaciones sin filas, si falla la petición principal muestra el mensaje del servidor y si falla sin mensaje del servidor muestra el mensaje genérico', () => {
      {
        preferencias.obtener.mockReturnValue(throwError(() => new Error('500')));
        recomendaciones.obtener.mockReturnValue(of([receta(1)]));

        const f = crear();

        expect(recomendaciones.obtener).toHaveBeenCalledExactlyOnceWith({ limite: 6 });
        expect(f.componentInstance.recomendaciones()).toHaveLength(1);
        expect(f.componentInstance.filas()).toEqual([]);
        expect(f.componentInstance.error()).toBe('');
      }

      reiniciar();

      {
        recomendaciones.obtener.mockReturnValue(
          throwError(() => new HttpErrorResponse({ status: 500, error: { error: 'Fallo del servidor' } }))
        );

        const f = crear();

        expect(f.componentInstance.error()).toBe('Fallo del servidor');
        expect(f.componentInstance.cargando()).toBe(false);
      }

      reiniciar();

      {
        recomendaciones.obtener.mockReturnValue(
          throwError(() => new HttpErrorResponse({ status: 0, error: null }))
        );

        const f = crear();

        expect(f.componentInstance.error()).toBe('No se pudieron cargar las recomendaciones.');
        expect(f.componentInstance.cargando()).toBe(false);
      }
    }, 15_000);
  });

  describe('filas por categoría favorita', () => {
    const receta = (id: number) => ({ recetaId: id, dificultad: 'facil', valoracion_media: 4 });
    const CATALOGO = [
      { id: 1, nombre: 'Postres' },
      { id: 2, nombre: 'Pasta' },
    ];

    function favoritas(
      ids: number[],
      respuesta: (categoria?: number) => unknown,
      catalogo = CATALOGO
    ) {
      preferencias.obtener.mockReturnValue(of({ categorias_favoritas: ids, ingredientes_excluidos: [] }));
      categorias.listar.mockReturnValue(of(catalogo));
      recomendaciones.obtener.mockImplementation((peticion: { categoria?: number }) =>
        respuesta(peticion.categoria)
      );
    }

    const filasOrdenadas = (f: Fixture) =>
      [...f.componentInstance.filas()].sort((a, b) => a.categoriaId - b.categoriaId);

    it('pide una fila por cada categoría favorita que existe en el catálogo, omite las filas sin resultados y si falla una categoría omite esa fila y mantiene el resto sin mostrar error', () => {
      {
        favoritas([1, 99, 2], (c) => of(c === undefined ? [] : [receta(c * 10)]));

        const f = crear();

        expect(filasOrdenadas(f)).toEqual([
          { categoriaId: 1, nombre: 'Postres', recomendaciones: [receta(10)] },
          { categoriaId: 2, nombre: 'Pasta', recomendaciones: [receta(20)] },
        ]);
        expect(recomendaciones.obtener).toHaveBeenCalledWith({ limite: 6, categoria: 1 });
        expect(recomendaciones.obtener.mock.calls.some(([p]) => p.categoria === 99)).toBe(false);
      }

      reiniciar();

      {
        favoritas([1, 2], (c) => of(c === 1 ? [] : [receta(20)]));

        const f = crear();

        expect(f.componentInstance.filas().map((fila) => fila.categoriaId)).toEqual([2]);
      }

      reiniciar();

      {
        favoritas([1, 2], (c) => (c === 2 ? throwError(() => new Error('500')) : of([receta(10)])));

        const f = crear();

        expect(f.componentInstance.filas().map((fila) => fila.categoriaId)).toEqual([1]);
        expect(f.componentInstance.error()).toBe('');
        expect(f.componentInstance.cargando()).toBe(false);
      }
    }, 15_000);

    it('muestra como máximo 5 filas', () => {
      const siete = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, nombre: `Categoría ${i + 1}` }));
      favoritas(
        siete.map((c) => c.id),
        (c) => of(c === undefined ? [] : [receta(c)]),
        siete
      );

      const f = crear();
      const ids = f.componentInstance.filas().map((fila) => fila.categoriaId);

      expect(ids).toHaveLength(5);
      expect(new Set(ids).size).toBe(5);
    }, 15_000);
  });
});