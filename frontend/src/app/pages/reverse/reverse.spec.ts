import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError, Subject } from 'rxjs';
import { beforeEach, it, vi } from 'vitest';

import { Reverse } from './reverse';
import { ReverseService } from '../../services/reverse.service';
import { RecomendacionReverse } from '../../models/reverse';
import { Component } from '@angular/core';
import { Navbar } from '../../components/navbar/navbar';

import { Input, Output, EventEmitter } from '@angular/core';
import { By } from '@angular/platform-browser';
import { NutritionDashboard } from '../../components/nutrition-dashboard/nutrition-dashboard';
import { EstadisticasReverse } from '../../models/reverse-estadisticas';
import { ObjetivosNutricionales } from '../../models/reverse';

@Component({
  selector: 'app-navbar',
  template: '',
  standalone: true,
})
class NavbarMock {}

@Component({
  selector: 'app-nutrition-dashboard',
  template: '',
  standalone: true,
})
class NutritionDashboardMock {

  @Input() objetivos: ObjetivosNutricionales = {};

  @Output() estadisticasActualizadas =
    new EventEmitter<EstadisticasReverse | null>();
}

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

  const prepararPrueba = async () => {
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
        remove: {
          imports: [
            Navbar,
            NutritionDashboard,
          ],
        },
        add: {
          imports: [
            NavbarMock,
            NutritionDashboardMock,
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(Reverse);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };
  beforeEach(prepararPrueba);

  async function reiniciar() {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    await prepararPrueba();
  }

  it('inicializa correctamente el componente y sus objetivos, permite modificar, desactivar y reactivar nutrientes y gestiona los filtros válidos, vacíos e inválidos', async () => {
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

    await reiniciar();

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

    await reiniciar();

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
  }, 15_000);

  it('realiza búsquedas con los objetivos y filtros seleccionados, impide realizar búsquedas sin objetivos nutricionales y gestiona los errores específicos y genéricos del backend', async () => {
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

    await reiniciar();

    component.objetivos.set({});
    component.buscar();

    expect(servicio.obtener).not.toHaveBeenCalled();
    expect(component.error()).toBe(
      'Selecciona al menos un objetivo nutricional.',
    );
    expect(component.cargando()).toBe(false);

    await reiniciar();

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
  }, 15_000);

  it('restablece los objetivos, filtros y estado de búsqueda, gestiona la navegación y las imágenes alternativas y cancela las peticiones al buscar, restablecer o destruir', async () => {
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

    await reiniciar();

    {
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
    }

    await reiniciar();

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
  }, 15_000);

  it('integra las estadísticas nutricionales y sincroniza los objetivos con el dashboard', () => {
    const estadisticas: EstadisticasReverse = {
      periodo: '7',
      preparaciones_totales: 3,
      preparaciones_analizadas: 2,
      medias: {
        kcal_racion: 428,
        proteinas_racion: 12.15,
        hidratos_racion: 56.7,
        grasas_racion: 17.75,
        azucares_racion: 4.25,
      },
      evolucion: [],
    };

    const elemento = fixture.nativeElement as HTMLElement;

    const dashboard = fixture.debugElement
      .query(By.directive(NutritionDashboardMock))
      .componentInstance as NutritionDashboardMock;

    expect(component.estadisticasNutricionales()).toBeNull();

    expect(dashboard.objetivos)
      .toEqual(component.objetivos());

    expect(elemento.querySelector('.reverse-contador'))
      .toBeNull();


    dashboard.estadisticasActualizadas.emit(estadisticas);

    fixture.detectChanges();

    expect(component.estadisticasNutricionales())
      .toEqual(estadisticas);

    const contador = elemento.querySelector('.reverse-contador');

    expect(contador?.querySelector('strong')?.textContent?.trim())
      .toBe('2');

    expect(contador?.textContent)
      .toContain('Preparaciones analizadas');

    expect(contador?.textContent)
      .toContain('De 3 finalizadas');

    dashboard.estadisticasActualizadas.emit({
      ...estadisticas,
      preparaciones_totales: 2,
    });

    fixture.detectChanges();

    expect(elemento.querySelector('.reverse-contador small'))
      .toBeNull();


    component.actualizarObjetivo(
      'kcal_racion',
      evento('1000')
    );

    fixture.detectChanges();

    expect(dashboard.objetivos.kcal_racion).toBe(1000);


    component.alternarNutriente('proteinas_racion');

    fixture.detectChanges();

    expect(dashboard.objetivos.proteinas_racion)
      .toBeUndefined();


    component.restablecer();

    fixture.detectChanges();

    expect(dashboard.objetivos.kcal_racion).toBe(500);
    expect(dashboard.objetivos.proteinas_racion).toBe(40);

    dashboard.estadisticasActualizadas.emit({
      ...estadisticas,
      preparaciones_totales: 0,
      preparaciones_analizadas: 0,
    });

    fixture.detectChanges();

    expect(
      elemento.querySelector('.reverse-contador strong')
        ?.textContent?.trim()
    ).toBe('0');


    dashboard.estadisticasActualizadas.emit(null);

    fixture.detectChanges();

    expect(component.estadisticasNutricionales()).toBeNull();

    expect(elemento.querySelector('.reverse-contador'))
      .toBeNull();
  }, 15_000);
  describe('plantilla', () => {
    const medias = { kcal_racion: 500, proteinas_racion: 20, hidratos_racion: 60, grasas_racion: 15, azucares_racion: 5 };

    it('muestra la búsqueda (parte 1 de 2)', async () => {
      for (const [_caso, preparar, textos] of [
        ['con resultados', (c: Reverse) => {
          c.recomendaciones.set([receta, { ...receta, recetaId: 42, titulo: 'Crema de calabaza' }]);
          c.busquedaRealizada.set(true);
          c.estadisticasNutricionales.set({ periodo: '7', preparaciones_totales: 9, preparaciones_analizadas: 4, medias, evolucion: [] });
          c.alternarNutriente('kcal_racion');
        }, ['Arroz con pollo y verduras', 'Crema de calabaza', 'De 9 finalizadas']],
        ['sin resultados', (c: Reverse) => c.busquedaRealizada.set(true), ['No encontramos recetas compatibles']],
      ] as const) {
        await reiniciar();

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          providers: [
            provideRouter([]),
            provideHttpClient(),
            provideHttpClientTesting(),
            { provide: ReverseService, useValue: servicio },
          ],
        });
        const pagina = TestBed.createComponent(Reverse);
        pagina.detectChanges();
        preparar(pagina.componentInstance);
        pagina.detectChanges();

        const contenido = (pagina.nativeElement as HTMLElement).textContent;
        for (const texto of textos) {
          expect(contenido).toContain(texto);
        }
      }
    }, 15_000);

    it('muestra la búsqueda (parte 2 de 2)', async () => {
      for (const [_caso, preparar, textos] of [
        ['buscando', (c: Reverse) => c.cargando.set(true), ['Buscando tus recetas ideales', 'Buscando recetas...']],
        ['con error', (c: Reverse) => c.error.set('Servidor caído'), ['No se pudo completar la búsqueda', 'Servidor caído']],
      ] as const) {
        await reiniciar();

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          providers: [
            provideRouter([]),
            provideHttpClient(),
            provideHttpClientTesting(),
            { provide: ReverseService, useValue: servicio },
          ],
        });
        const pagina = TestBed.createComponent(Reverse);
        pagina.detectChanges();
        preparar(pagina.componentInstance);
        pagina.detectChanges();

        const contenido = (pagina.nativeElement as HTMLElement).textContent;
        for (const texto of textos) {
          expect(contenido).toContain(texto);
        }
      }
    }, 15_000);
  });
});