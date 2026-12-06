import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { Reverse } from './reverse';
import { ReverseService } from '../../services/reverse.service';
import { RecomendacionReverse } from '../../models/reverse';
import { Component } from '@angular/core';
import { Navbar } from '../../components/navbar/navbar';

@Component({
  selector: 'app-navbar',
  template: '',
  standalone: true,
})
class NavbarMock {}

describe('Reverse', () => {
  let component: Reverse;
  let fixture: ComponentFixture<Reverse>;

  const servicio = { obtener: vi.fn() };
  const router = { navigate: vi.fn() };

  const receta: RecomendacionReverse = {
    recetaId: 41,
    puntuacion: 0.74,
    afinidad: 51,
    similitudNutricional: 84,
    compatibilidad: 74,
    motivo: 'Coincide con tus preferencias',
    titulo: 'Arroz con pollo y verduras',
    imagen_url: '/api/recetas/41/imagen',
    dificultad: 'media',
    tiempo_preparacion_min: 50,
    valoracion_media: 3.25,
    num_resenas: 4,
    kcal_racion: 564,
    proteinas_racion: 30.8,
    hidratos_racion: 74.8,
    grasas_racion: 14.9,
    azucares_racion: 5.7,
  };

  function evento(valor: string): Event {
    const input = document.createElement('input');
    input.value = valor;
    return { target: input } as unknown as Event;
  }

  beforeEach(async () => {
    vi.resetAllMocks();
    servicio.obtener.mockReturnValue(of([receta]));

    await TestBed.configureTestingModule({
      imports: [Reverse],
      providers: [
        { provide: ReverseService, useValue: servicio },
        { provide: Router, useValue: router },
      ],
    })
      .overrideComponent(Reverse, {
        remove: { imports: [Navbar] },
        add: { imports: [NavbarMock] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(Reverse);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('inicializa correctamente el componente y sus objetivos', () => {
    const elemento = fixture.nativeElement as HTMLElement;
    expect(component).toBeTruthy();

    expect(component.objetivos()).toEqual({
      kcal_racion: 500,
      proteinas_racion: 40,
      hidratos_racion: 50,
      grasas_racion: 15,
      azucares_racion: 5,
    });

    expect(elemento.textContent).toContain('Cooked Reverse');
    expect(elemento.querySelectorAll('input[type="range"]').length).toBe(5);
    expect(component.objetivosActivos()).toBe(5);
    expect(component.filtros()).toEqual({});
    expect(component.recomendaciones()).toEqual([]);
    expect(component.cargando()).toBe(false);
    expect(component.busquedaRealizada()).toBe(false);
    expect(component.error()).toBe('');
    expect(component.limite).toBe(3);
  });

  

  it('permite modificar, desactivar y reactivar nutrientes', () => {
    component.actualizarObjetivo('kcal_racion', evento('650'));
    expect(component.objetivos().kcal_racion).toBe(650);

    component.actualizarObjetivo('azucares_racion', evento('0'));
    expect(component.objetivos().azucares_racion).toBe(0);
    expect(component.nutrienteActivo('azucares_racion')).toBe(true);

    component.alternarNutriente('proteinas_racion');
    expect(component.nutrienteActivo('proteinas_racion')).toBe(false);
    expect(component.objetivosActivos()).toBe(4);

    component.alternarNutriente('proteinas_racion');
    expect(component.objetivos().proteinas_racion).toBe(40);
    expect(component.objetivosActivos()).toBe(5);

    // Comprueba que un nutriente desconocido no modifica los objetivos.
    const objetivosAnteriores = { ...component.objetivos() };

    component.alternarNutriente('desconocido' as never);

    expect(component.objetivos()).toEqual(objetivosAnteriores);
  });

  it('gestiona los filtros válidos, vacíos e inválidos', () => {
    component.actualizarFiltro('kcalMax', evento('550'));
    component.actualizarFiltro('grasasMax', evento('0'));

    expect(component.filtros()).toEqual({
      kcalMax: 550,
      grasasMax: 0,
    });

    for (const valor of ['', '-10', 'abc', 'Infinity']) {
      component.actualizarFiltro('kcalMax', evento('550'));
      component.actualizarFiltro('kcalMax', evento(valor));

      expect(component.filtros().kcalMax).toBeUndefined();
    }
  });

  it('realiza búsquedas con los objetivos y filtros seleccionados', () => {
    const respuesta = new Subject<RecomendacionReverse[]>();
    servicio.obtener.mockReturnValue(respuesta);

    component.alternarNutriente('azucares_racion');
    component.actualizarFiltro('kcalMax', evento('550'));
    component.buscar();

    expect(component.cargando()).toBe(true);

    expect(servicio.obtener).toHaveBeenCalledWith({
      objetivos: {
        kcal_racion: 500,
        proteinas_racion: 40,
        hidratos_racion: 50,
        grasas_racion: 15,
      },
      filtros: { kcalMax: 550 },
      limite: 3,
    });

    respuesta.next([receta]);
    respuesta.complete();

    expect(component.recomendaciones()).toEqual([receta]);
    expect(component.busquedaRealizada()).toBe(true);
    expect(component.cargando()).toBe(false);

    servicio.obtener.mockReturnValue(of([]));
    component.buscar();

    expect(component.recomendaciones()).toEqual([]);
    expect(component.busquedaRealizada()).toBe(true);
    expect(component.cargando()).toBe(false);
  });

  it('impide realizar búsquedas sin objetivos nutricionales', () => {
    component.objetivos.set({});
    component.buscar();

    expect(servicio.obtener).not.toHaveBeenCalled();
    expect(component.error()).toBe(
      'Selecciona al menos un objetivo nutricional.',
    );
    expect(component.cargando()).toBe(false);
  });

  it('gestiona los errores específicos y genéricos del backend', () => {
    servicio.obtener.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 400,
        error: { error: 'Objetivo nutricional inválido' },
      })),
    );

    component.buscar();
    expect(component.error()).toBe('Objetivo nutricional inválido');
    expect(component.cargando()).toBe(false);

    servicio.obtener.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );

    component.buscar();
    expect(component.error()).toBe(
      'No se pudieron cargar las recomendaciones.',
    );
    expect(component.cargando()).toBe(false);
  });

  it('restablece los objetivos, filtros y estado de búsqueda', () => {
    component.actualizarObjetivo('kcal_racion', evento('800'));
    component.alternarNutriente('azucares_racion');
    component.actualizarFiltro('kcalMax', evento('900'));

    component.buscar();
    component.restablecer();

    expect(component.objetivosActivos()).toBe(5);
    expect(component.objetivos().kcal_racion).toBe(500);
    expect(component.filtros()).toEqual({});
    expect(component.recomendaciones()).toEqual([]);
    expect(component.busquedaRealizada()).toBe(false);
    expect(component.cargando()).toBe(false);
    expect(component.error()).toBe('');
  });

  it('gestiona la navegación y las imágenes alternativas', () => {
    component.onVerReceta(41);
    expect(router.navigate).toHaveBeenCalledWith(['/recetas', 41]);

    const imagen = document.createElement('img');
    imagen.src = '/api/recetas/41/imagen';

    const error = { target: imagen } as unknown as Event;

    component.onImagenError(error);
    expect(imagen.src.endsWith(component.imagenPorDefecto)).toBe(true);

    const src = imagen.src;

    component.onImagenError(error);
    expect(imagen.src).toBe(src);
  });

  it('cancela las peticiones al buscar, restablecer o destruir', () => {
    const primera = new Subject<RecomendacionReverse[]>();
    const segunda = new Subject<RecomendacionReverse[]>();
    const tercera = new Subject<RecomendacionReverse[]>();

    servicio.obtener.mockReturnValue(primera);
    component.buscar();
    expect(primera.observed).toBe(true);

    servicio.obtener.mockReturnValue(segunda);
    component.buscar();
    expect(primera.observed).toBe(false);
    expect(segunda.observed).toBe(true);

    component.restablecer();
    expect(segunda.observed).toBe(false);

    servicio.obtener.mockReturnValue(tercera);
    component.buscar();

    fixture.destroy();
    expect(tercera.observed).toBe(false);
  });
});