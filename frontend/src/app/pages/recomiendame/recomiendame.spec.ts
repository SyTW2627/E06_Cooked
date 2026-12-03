import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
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

  beforeEach(() => {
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
  });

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
    it('"Alta en proteína (≥ 20 g)" pide las recomendaciones con proteinasMin 20 y queda marcado', () => {
      const f = crear();

      pulsar(f, 'Alta en proteína (≥ 20 g)');

      expect(ultimaLlamada()).toEqual({ limite: 6, proteinasMin: 20 });
      expect(boton(f, 'Alta en proteína (≥ 20 g)').getAttribute('aria-pressed')).toBe('true');
    });

    it('se combinan entre sí y se desactivan al pulsarlos de nuevo', () => {
      const f = crear();

      pulsar(f, 'Alta en proteína (≥ 20 g)');
      pulsar(f, 'Baja en grasas (≤ 15 g)');
      expect(ultimaLlamada()).toEqual({ limite: 6, proteinasMin: 20, grasasMax: 15 });

      pulsar(f, 'Alta en proteína (≥ 20 g)');
      expect(ultimaLlamada()).toEqual({ limite: 6, grasasMax: 15 });
      expect(boton(f, 'Alta en proteína (≥ 20 g)').getAttribute('aria-pressed')).toBe('false');
    });
  });

  describe('calorías máximas', () => {
    it.each(['Enter', 'Aplicar'])('el campo aplica con %s y no mientras se escribe', (forma) => {
      const f = crear();
      const llamadas = recomendaciones.obtener.mock.calls.length;

      escribir(f, '450');
      expect(recomendaciones.obtener).toHaveBeenCalledTimes(llamadas);
      expect(estado(f)).toContain('Sin límite');

      if (forma === 'Enter') pulsarEnter(f);
      else pulsar(f, 'Aplicar');

      expect(ultimaLlamada()).toEqual({ limite: 6, kcalMax: 450 });
      expect(estado(f)).toContain('Hasta 450 kcal por ración');
    });

    it.each(['', '12.5', '40', '2001', 'texto'])('el valor no válido %j muestra el error y no cambia el filtro', (valor) => {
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
    });

    it('una cantidad rápida rellena el campo, aplica y queda marcada solo ella', () => {
      const f = crear();

      pulsar(f, '≤ 300 kcal');

      expect(campo(f).value).toBe('300');
      expect(ultimaLlamada()).toEqual({ limite: 6, kcalMax: 300 });
      expect(boton(f, '≤ 300 kcal').getAttribute('aria-pressed')).toBe('true');
      expect(boton(f, '≤ 400 kcal').getAttribute('aria-pressed')).toBe('false');
    });

    it('un valor escrito marca su cantidad rápida solo si coincide', () => {
      const f = crear();

      escribir(f, '300');
      pulsarEnter(f);
      expect(boton(f, '≤ 300 kcal').getAttribute('aria-pressed')).toBe('true');

      escribir(f, '350');
      pulsarEnter(f);
      const marcadas = [...main(f).querySelectorAll('.kcal [aria-pressed="true"]')];
      expect(marcadas).toEqual([]);
    });

    it('pulsar de nuevo la cantidad aplicada la quita', () => {
      const f = crear();

      pulsar(f, '≤ 300 kcal');
      pulsar(f, '≤ 300 kcal');

      expect(campo(f).value).toBe('');
      expect(ultimaLlamada()).toEqual({ limite: 6 });
      expect(boton(f, '≤ 300 kcal').getAttribute('aria-pressed')).toBe('false');
      expect(estado(f)).toContain('Sin límite');
    });

    it.each([
      [300, 300],
      [600, 400],
    ])('con "Recetas ligeras" (400) y %i kcal aplicadas envía kcal_max %i', (aplicadas, esperado) => {
      const f = crear();

      pulsar(f, 'Recetas ligeras');
      escribir(f, String(aplicadas));
      pulsar(f, 'Aplicar');

      expect(ultimaLlamada()).toEqual({ limite: 6, kcalMax: esperado });
    });

    it('"Quitar" vacía el campo y vuelve a "Sin límite"', () => {
      const f = crear();
      escribir(f, '450');
      pulsarEnter(f);

      pulsar(f, 'Quitar');

      expect(campo(f).value).toBe('');
      expect(estado(f)).toContain('Sin límite');
      expect(ultimaLlamada()).toEqual({ limite: 6 });
    });
  });

  it('con lista vacía muestra el mensaje de siempre', () => {
    const f = crear();

    pulsar(f, 'Alta en proteína (≥ 20 g)');

    expect(main(f).textContent).toContain('No hemos encontrado recetas con este filtro. Prueba con otro.');
  });
});
