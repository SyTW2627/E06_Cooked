import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IndicadorAfinidad, TEXTO_ARIA_AFINIDAD, UMBRAL_MOTIVO_AFINIDAD } from './indicador-afinidad';
import { Afinidad, DesgloseAfinidad } from '../../models/afinidad';
import { AfinidadService } from '../../services/afinidad.service';
import { AuthService } from '../../services/auth.service';

const DESGLOSE: DesgloseAfinidad = {
  contenido: { puntuacion: 80, peso: 0.5 },
  popularidad: { puntuacion: 60, peso: 0.3 },
  colaborativo: { puntuacion: 70, peso: 0.2 },
};

const MOTIVO_CONTENIDO = 'Se parece a «Gazpacho andaluz», que valoraste con 5';

function calculada(afinidad: number, cambios: Partial<{ motivo: string; personalizada: boolean; desglose: DesgloseAfinidad }> = {}): Afinidad {
  return { estado: 'calculada', afinidad, motivo: MOTIVO_CONTENIDO, personalizada: true, desglose: DESGLOSE, ...cambios };
}

describe('IndicadorAfinidad', () => {
  const afinidadService = { obtener: vi.fn() };
  const auth = { sesionActiva: vi.fn() };

  const preparar = () => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: AfinidadService, useValue: afinidadService },
        { provide: AuthService, useValue: auth },
      ],
    });
    auth.sesionActiva.mockReturnValue(true);
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  function crear(formato: 'anillo' | 'chip' = 'anillo') {
    const fixture = TestBed.createComponent(IndicadorAfinidad);
    fixture.componentRef.setInput('formato', formato);
    fixture.componentRef.setInput('receta', { id: 5 });
    fixture.detectChanges();
    return fixture;
  }

  function pintar(afinidad: Afinidad, formato: 'anillo' | 'chip' = 'anillo'): HTMLElement {
    afinidadService.obtener.mockReturnValue(of(afinidad));
    return crear(formato).nativeElement as HTMLElement;
  }

  describe('carga', () => {
    it('sin sesión no pide nada ni muestra nada, si la petición falla no muestra nada y vuelve a pedirla si cambia la receta (por ejemplo, tras escribir una reseña)', () => {
      auth.sesionActiva.mockReturnValue(false);

      const html = crear().nativeElement as HTMLElement;

      expect(afinidadService.obtener).not.toHaveBeenCalled();
      expect(html.textContent?.trim()).toBe('');

      reiniciar();

      afinidadService.obtener.mockReturnValue(throwError(() => new Error('401')));

      expect((crear().nativeElement as HTMLElement).textContent?.trim()).toBe('');

      reiniciar();

      afinidadService.obtener.mockReturnValue(of(calculada(72)));
      const fixture = crear();

      afinidadService.obtener.mockReturnValue(of({ estado: 'resenada', puntuacion: 4 }));
      fixture.componentRef.setInput('receta', { id: 5 });
      fixture.detectChanges();

      expect(afinidadService.obtener).toHaveBeenCalledTimes(2);
      expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe('La valoraste con 4 ★');
    }, 15_000);
  });

  describe('anillo', () => {
    it('con sesión pide la afinidad de la receta y muestra el porcentaje, "Estimación para ti" y el aria-label de no comparar y el umbral del motivo es 50', () => {
      const html = pintar(calculada(72));

      expect(afinidadService.obtener).toHaveBeenCalledWith(5);
      expect(html.textContent).toContain('72 %');
      expect(html.textContent).toContain('de afinidad');
      expect(html.textContent).toContain('Estimación para ti');
      expect(html.querySelector('[aria-label]')?.getAttribute('aria-label')).toBe(TEXTO_ARIA_AFINIDAD);

      reiniciar();

      expect(UMBRAL_MOTIVO_AFINIDAD).toBe(50);
    }, 15_000);

    it('con afinidad el motivo personal se muestra', () => {
      for (const [valor, visible] of [
        [50, true],
        [49, false],
      ] satisfies [number, boolean][]) {
        reiniciar();

        const html = pintar(calculada(valor));

        expect(html.querySelector('.afinidad__motivo') !== null).toBe(visible);
      }
    }, 15_000);

    it('no muestra el motivo de popularidad "" aunque la afinidad sea alta', () => {
      for (const motivo of [
        'Popular en Cooked: 4 de media en 2 reseñas',
        'Receta nueva, todavía sin reseñas',
      ]) {
        reiniciar();

        const html = pintar(calculada(77, { motivo }));

        expect(html.textContent).toContain('77 %');
        expect(html.querySelector('.afinidad__motivo')).toBeNull();
      }
    }, 15_000);

    it('muestra el motivo personal ""', () => {
      for (const motivo of [
        'A usuarios con gustos parecidos a los tuyos les gustó esta receta',
        'Coincide con tu categoría favorita',
      ]) {
        reiniciar();

        const html = pintar(calculada(77, { motivo }));

        expect(html.querySelector('.afinidad__motivo')?.textContent?.trim()).toBe(motivo);
      }
    }, 15_000);
  });

  describe('desplegable "Ver cómo se calcula"', () => {
    function boton(html: HTMLElement): HTMLButtonElement {
      return html.querySelector('button.afinidad__ver') as HTMLButtonElement;
    }

    function abrir(afinidad: Afinidad) {
      afinidadService.obtener.mockReturnValue(of(afinidad));
      const fixture = crear();
      const html = fixture.nativeElement as HTMLElement;
      boton(html).click();
      fixture.detectChanges();
      return html;
    }

    it('está cerrado por defecto, se abre y se cierra con el botón, y aria-controls apunta al desglose, muestra contenido, popularidad y colaborativo con su puntuación, su barra y su peso y un método sin datos muestra "—" y explica por qué, sin barra', () => {
      {
        afinidadService.obtener.mockReturnValue(of(calculada(72)));
        const fixture = crear();
        const html = fixture.nativeElement as HTMLElement;

        expect(boton(html).textContent?.trim()).toBe('Ver cómo se calcula');
        expect(boton(html).getAttribute('aria-expanded')).toBe('false');
        expect(html.querySelector('.desglose')).toBeNull();

        boton(html).click();
        fixture.detectChanges();
        expect(boton(html).getAttribute('aria-expanded')).toBe('true');
        const desglose = html.querySelector('.desglose');
        expect(desglose).not.toBeNull();
        expect(desglose?.id).toBe(boton(html).getAttribute('aria-controls'));

        boton(html).click();
        fixture.detectChanges();
        expect(boton(html).getAttribute('aria-expanded')).toBe('false');
        expect(html.querySelector('.desglose')).toBeNull();
      }

      reiniciar();

      {
        const html = abrir(calculada(72));
        const filas = [...html.querySelectorAll('.desglose li')];

        expect(filas.map((f) => f.querySelector('.desglose__nombre')?.textContent?.trim())).toEqual([
          'Parecido a recetas que te gustaron',
          'Popularidad y tus categorías favoritas',
          'Usuarios con gustos parecidos',
        ]);
        expect(filas.map((f) => f.querySelector('.desglose__valor')?.textContent?.trim())).toEqual(['80', '60', '70']);
        expect(filas.map((f) => f.querySelector('.desglose__peso')?.textContent?.trim())).toEqual([
          'peso 50 %', 'peso 30 %', 'peso 20 %',
        ]);
        expect((filas[0].querySelector('.desglose__relleno') as HTMLElement).style.width).toBe('80%');
      }

      reiniciar();

      {
        const html = abrir(calculada(41, {
          desglose: { contenido: null, popularidad: { puntuacion: 60, peso: 0.3 }, colaborativo: null },
        }));
        const [contenido, popularidad, colaborativo] = [...html.querySelectorAll('.desglose li')];

        expect(contenido.querySelector('.desglose__valor')?.textContent?.trim()).toBe('—');
        expect(contenido.textContent).toContain('Aún no has valorado recetas con 4 o 5 ★');
        expect(contenido.querySelector('.desglose__barra')).toBeNull();
        expect(colaborativo.querySelector('.desglose__valor')?.textContent?.trim()).toBe('—');
        expect(colaborativo.textContent).toContain('Aún no hay usuarios con gustos parecidos a los tuyos');
        expect(popularidad.querySelector('.desglose__valor')?.textContent?.trim()).toBe('60');
      }
    }, 15_000);
  });

  describe('textos sin cifra y chip', () => {
    it('en el anillo, una receta muestra un texto sin cifra ni desplegable', () => {
      for (const [_caso, afinidad, texto] of [
        ['sin datos personales', calculada(40, { motivo: 'Popular', personalizada: false }), 'Valora algunas recetas para ver tu afinidad'],
        ['ya reseñada', { estado: 'resenada', puntuacion: 4 }, 'La valoraste con 4 ★'],
        ['con un ingrediente excluido', { estado: 'excluida' }, 'Lleva un ingrediente que has excluido'],
      ] satisfies [string, Afinidad, string][]) {
        reiniciar();

        const html = pintar(afinidad);

        expect(html.textContent?.trim()).toBe(texto);
        expect(html.textContent).not.toContain('%');
        expect(html.querySelector('button')).toBeNull();
      }
    }, 15_000);

    it('en el anillo no muestra nada para una receta propia y el chip muestra solo el porcentaje, sin motivo ni desplegable', () => {
      expect(pintar({ estado: 'propia' }).textContent?.trim()).toBe('');

      reiniciar();

      const html = pintar(calculada(72), 'chip');

      expect(html.textContent?.trim()).toBe('72 % de afinidad');
      expect(html.querySelector('button')).toBeNull();
      expect(html.querySelector('[aria-label]')?.getAttribute('aria-label'))
        .toBe(`72 % de afinidad. ${TEXTO_ARIA_AFINIDAD}`);
    }, 15_000);

    it('el chip no muestra nada para una receta (parte 1 de 2)', () => {
      for (const [_caso, afinidad] of [
        ['propia', { estado: 'propia' }],
        ['reseñada', { estado: 'resenada', puntuacion: 4 }],
      ] satisfies [string, Afinidad][]) {
        reiniciar();

        expect(pintar(afinidad, 'chip').textContent?.trim()).toBe('');
      }
    }, 15_000);

    it('el chip no muestra nada para una receta (parte 2 de 2)', () => {
      for (const [_caso, afinidad] of [
        ['excluida', { estado: 'excluida' }],
        ['sin datos personales', calculada(40, { motivo: 'Popular', personalizada: false })],
      ] satisfies [string, Afinidad][]) {
        reiniciar();

        expect(pintar(afinidad, 'chip').textContent?.trim()).toBe('');
      }
    }, 15_000);
  });
});
