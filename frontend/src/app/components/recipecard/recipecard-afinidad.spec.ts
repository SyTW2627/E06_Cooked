import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecipeCard } from './recipecard';
import { Receta } from '../../models/receta';
import { ETIQUETA_DIFICULTAD } from '../../models/catalogo';
import { AfinidadService } from '../../services/afinidad.service';
import { AuthService } from '../../services/auth.service';

describe('RecipeCard', () => {
  const afinidadService = { obtener: vi.fn() };
  const auth = { sesionActiva: vi.fn() };

  const IMAGEN_POR_DEFECTO = '/images/receta-sin-imagen.jpg';

  const receta = {
    id: 31,
    titulo: 'Gazpacho andaluz',
    descripcion: null,
    imagen_url: null,
    tiempo_preparacion_min: 15,
    dificultad: 'facil',
    valoracion_media: 4.5,
    num_resenas: 2,
    nutricion: { por_racion: { kcal: null, proteinas_g: null, hidratos_g: null, azucares_g: null, grasas_g: null } },
  } as unknown as Receta;

  const conReceta = (cambios: Record<string, unknown>) =>
    ({ ...receta, ...cambios }) as unknown as Receta;

  const conNutricion = (porRacion: Record<string, number | null>) =>
    conReceta({
      nutricion: {
        por_racion: {
          kcal: null,
          proteinas_g: null,
          hidratos_g: null,
          azucares_g: null,
          grasas_g: null,
          ...porRacion,
        },
      },
    });

  function tarjeta(valoresReceta: Receta = receta): RecipeCard {
    const componente = new RecipeCard();
    componente.receta = valoresReceta;
    return componente;
  }

  function crear(entradas: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(RecipeCard);
    fixture.componentRef.setInput('receta', receta);
    for (const [nombre, valor] of Object.entries(entradas)) {
      fixture.componentRef.setInput(nombre, valor);
    }
    fixture.detectChanges();
    return fixture;
  }

  function pintar(): HTMLElement {
    return crear().nativeElement as HTMLElement;
  }

  const preparar = () => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: AfinidadService, useValue: afinidadService },
        { provide: AuthService, useValue: auth },
      ],
    });
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  describe('chip de afinidad', () => {
    it('con sesión muestra el chip con el porcentaje de la receta que recibe y sin sesión la tarjeta no muestra el chip', () => {
      {
        auth.sesionActiva.mockReturnValue(true);
        afinidadService.obtener.mockReturnValue(
          of({
            estado: 'calculada',
            afinidad: 81,
            motivo: 'Popular',
            personalizada: true,
            desglose: { contenido: null, popularidad: { puntuacion: 81, peso: 0.3 }, colaborativo: null },
          })
        );

        const html = pintar();

        expect(afinidadService.obtener).toHaveBeenCalledWith(31);
        expect(html.querySelector('.afinidad-chip')?.textContent?.trim()).toBe('81 % de afinidad');
        expect(html.textContent).not.toContain('Popular');
      }

      reiniciar();

      {
        auth.sesionActiva.mockReturnValue(false);

        const html = pintar();

        expect(afinidadService.obtener).not.toHaveBeenCalled();
        expect(html.querySelector('.afinidad-chip')).toBeNull();
      }
    }, 15_000);
  });

  describe('valores por defecto', () => {
    it('tiene la etiqueta, la imagen y el favorito por defecto y expone las etiquetas de dificultad del catálogo', () => {
      const componente = new RecipeCard();

      expect(componente.etiqueta).toBe('RECETA DEL DÍA');
      expect(componente.esFavorita).toBe(false);
      expect(componente.imagenPorDefecto).toBe(IMAGEN_POR_DEFECTO);
      expect(componente.imagenActual).toBe('');

      reiniciar();

      expect(new RecipeCard().etiquetaDificultad).toBe(ETIQUETA_DIFICULTAD);
    }, 15_000);
  });

  describe('imagen', () => {
    it('usa la imagen de la receta si la tiene, sin imagen en la receta usa la imagen por defecto y usa la imagen por defecto que se le indique', () => {
      {
        const fixture = crear({ receta: conReceta({ imagen_url: '/img/gazpacho.jpg' }) });

        expect(fixture.componentInstance.imagenActual).toBe('/img/gazpacho.jpg');
      }

      reiniciar();

      {
        const fixture = crear();

        expect(fixture.componentInstance.imagenActual).toBe(IMAGEN_POR_DEFECTO);
      }

      reiniciar();

      {
        const fixture = crear({ imagenPorDefecto: '/img/otra.jpg' });

        expect(fixture.componentInstance.imagenActual).toBe('/img/otra.jpg');
      }
    }, 15_000);

    it('sin receta usa la imagen por defecto, se actualiza al cambiar de receta y onImagenError cambia a la imagen por defecto', () => {
      const componente = new RecipeCard();

      componente.ngOnChanges();

      expect(componente.imagenActual).toBe(IMAGEN_POR_DEFECTO);

      reiniciar();

      {
        const fixture = crear({ receta: conReceta({ imagen_url: '/img/a.jpg' }) });

        fixture.componentRef.setInput('receta', conReceta({ imagen_url: '/img/b.jpg' }));
        fixture.detectChanges();

        expect(fixture.componentInstance.imagenActual).toBe('/img/b.jpg');
      }

      reiniciar();

      {
        const fixture = crear({ receta: conReceta({ imagen_url: '/img/rota.jpg' }) });

        fixture.componentInstance.onImagenError();

        expect(fixture.componentInstance.imagenActual).toBe(IMAGEN_POR_DEFECTO);
      }
    }, 15_000);

    it('onImagenError respeta la imagen por defecto indicada y tras un error, una receta nueva recupera su propia imagen', () => {
      {
        const fixture = crear({
          receta: conReceta({ imagen_url: '/img/rota.jpg' }),
          imagenPorDefecto: '/img/otra.jpg',
        });

        fixture.componentInstance.onImagenError();

        expect(fixture.componentInstance.imagenActual).toBe('/img/otra.jpg');
      }

      reiniciar();

      {
        const fixture = crear({ receta: conReceta({ imagen_url: '/img/rota.jpg' }) });
        fixture.componentInstance.onImagenError();

        fixture.componentRef.setInput('receta', conReceta({ imagen_url: '/img/buena.jpg' }));
        fixture.detectChanges();

        expect(fixture.componentInstance.imagenActual).toBe('/img/buena.jpg');
      }
    }, 15_000);
  });

  describe('rating', () => {
    it('con valoración media muestra', () => {
      for (const [valoracion, esperado] of [
        [4.5, '4.5'],
        [4, '4.0'],
        [0, '0.0'],
        [3.14, '3.1'],
        [4.96, '5.0'],
      ] satisfies [number, string][]) {
        reiniciar();

        const componente = tarjeta(conReceta({ valoracion_media: valoracion }));

        expect(componente.rating).toBe(esperado);
      }
    }, 15_000);
  });

  describe('segmentosNutricion', () => {
    it('sin datos nutricionales no hay segmentos y con calorías, azúcares y grasas devuelve los tres en ese orden', () => {
      expect(tarjeta().segmentosNutricion).toEqual([]);

      reiniciar();

      const componente = tarjeta(conNutricion({ kcal: 250, azucares_g: 12, grasas_g: 8 }));

      expect(componente.segmentosNutricion).toEqual([
        { etiqueta: 'Calorías', valor: 250, unidad: 'kcal', color: '#4E2A47' },
        { etiqueta: 'Azúcares', valor: 12, unidad: 'g', color: '#C6A15B' },
        { etiqueta: 'Grasas', valor: 8, unidad: 'g', color: '#B99BAF' },
      ]);
    }, 15_000);

    it('con omite los que no tienen dato', () => {
      for (const [_caso, porRacion, etiquetas] of [
        ['solo calorías', { kcal: 250 }, ['Calorías']],
        ['solo azúcares', { azucares_g: 12 }, ['Azúcares']],
        ['solo grasas', { grasas_g: 8 }, ['Grasas']],
        ['calorías y grasas', { kcal: 250, grasas_g: 8 }, ['Calorías', 'Grasas']],
      ] satisfies [string, { kcal: number; } | { azucares_g: number; } | { grasas_g: number; } | { kcal: number; grasas_g: number; }, string[]][]) {
        reiniciar();

        const componente = tarjeta(conNutricion(porRacion));

        expect(componente.segmentosNutricion.map((s) => s.etiqueta)).toEqual(etiquetas);
      }
    }, 15_000);

    it('conserva los valores 0, que no son datos que falten y ignora proteínas e hidratos', () => {
      {
        const componente = tarjeta(conNutricion({ kcal: 0, azucares_g: 0, grasas_g: 0 }));

        expect(componente.segmentosNutricion.map((s) => s.valor)).toEqual([0, 0, 0]);
      }

      reiniciar();

      {
        const componente = tarjeta(conNutricion({ proteinas_g: 20, hidratos_g: 30 }));

        expect(componente.segmentosNutricion).toEqual([]);
      }
    }, 15_000);
  });

  describe('eventos', () => {
    it('onVerReceta emite el id de la receta, onFavorito marca como favorita una receta que no lo es, onFavorito quita de favoritas una receta que lo es y onFavorito no cambia esFavorita por sí mismo', () => {
      {
        const componente = tarjeta();
        const emitir = vi.spyOn(componente.verReceta, 'emit');

        componente.onVerReceta();

        expect(emitir).toHaveBeenCalledExactlyOnceWith(31);
      }

      reiniciar();

      {
        const componente = tarjeta();
        const emitir = vi.spyOn(componente.favoritoCambiado, 'emit');

        componente.onFavorito();

        expect(emitir).toHaveBeenCalledExactlyOnceWith({ id: 31, favorita: true });
      }

      reiniciar();

      {
        const componente = tarjeta();
        componente.esFavorita = true;
        const emitir = vi.spyOn(componente.favoritoCambiado, 'emit');

        componente.onFavorito();

        expect(emitir).toHaveBeenCalledExactlyOnceWith({ id: 31, favorita: false });
      }

      reiniciar();

      {
        const componente = tarjeta();

        componente.onFavorito();

        expect(componente.esFavorita).toBe(false);
      }
    }, 15_000);
  });
});