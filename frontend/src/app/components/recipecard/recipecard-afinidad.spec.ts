import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecipeCard } from './recipecard';
import { Receta } from '../../models/receta';
import { AfinidadService } from '../../services/afinidad.service';
import { AuthService } from '../../services/auth.service';

describe('RecipeCard: chip de afinidad', () => {
  const afinidadService = { obtener: vi.fn() };
  const auth = { sesionActiva: vi.fn() };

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

  function pintar(): HTMLElement {
    const fixture = TestBed.createComponent(RecipeCard);
    fixture.componentRef.setInput('receta', receta);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: AfinidadService, useValue: afinidadService },
        { provide: AuthService, useValue: auth },
      ],
    });
  });

  it('con sesión muestra el chip con el porcentaje de la receta que recibe', () => {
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
  });

  it('sin sesión la tarjeta no muestra el chip', () => {
    auth.sesionActiva.mockReturnValue(false);

    const html = pintar();

    expect(afinidadService.obtener).not.toHaveBeenCalled();
    expect(html.querySelector('.afinidad-chip')).toBeNull();
  });
});
