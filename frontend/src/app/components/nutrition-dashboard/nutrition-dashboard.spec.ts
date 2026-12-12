import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, it, vi } from 'vitest';
import { of, throwError, Subject } from 'rxjs';

import { NutritionDashboard } from './nutrition-dashboard';
import { ReverseEstadisticasService } from '../../services/reverse-estadisticas.service';
import { EstadisticasReverse } from '../../models/reverse-estadisticas';

describe('NutritionDashboard', () => {

  let fixture: ComponentFixture<NutritionDashboard>;
  let component: NutritionDashboard;

  const servicio = {
    obtenerEstadisticas: vi.fn(),
  };

  const medias = {
    kcal_racion: 428,
    proteinas_racion: 12.15,
    hidratos_racion: 56.7,
    grasas_racion: 17.75,
    azucares_racion: 4.25,
  };

  const estadisticas: EstadisticasReverse = {
    periodo: '7',
    preparaciones_totales: 2,
    preparaciones_analizadas: 2,
    medias,
    evolucion: [
      {
        fecha: '2026-12-07',
        preparaciones: 2,
        ...medias,
      },
    ],
  };

  const preparar = async () => {
    vi.resetAllMocks();

    servicio.obtenerEstadisticas.mockReturnValue(
      of(estadisticas)
    );

    await TestBed.configureTestingModule({
      imports: [NutritionDashboard],
      providers: [
        {
          provide: ReverseEstadisticasService,
          useValue: servicio,
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NutritionDashboard);
    component = fixture.componentInstance;
  };
  beforeEach(preparar);

  async function reiniciar() {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    await preparar();
  }

  it('carga las estadísticas, cambia el periodo y comunica los resultados, calcula y formatea las diferencias nutricionales y gestiona la carga, los errores, el reintento y la cancelación de peticiones', async () => {
    const emitir = vi.spyOn(
      component.estadisticasActualizadas,
      'emit'
    );

    component.ngOnInit();

    expect(component.periodo()).toBe('7');

    expect(servicio.obtenerEstadisticas)
      .toHaveBeenCalledWith('7');

    expect(component.estadisticas())
      .toEqual(estadisticas);

    expect(component.cargando()).toBe(false);
    expect(component.error()).toBe('');

    expect(emitir).toHaveBeenCalledWith(null);
    expect(emitir).toHaveBeenLastCalledWith(estadisticas);

    // Evitar peticiones innecesarias.
    component.cambiarPeriodo('7');

    expect(servicio.obtenerEstadisticas)
      .toHaveBeenCalledTimes(1);

    // Cambiar el periodo.
    const mensual: EstadisticasReverse = {
      ...estadisticas,
      periodo: 'all',
    };

    servicio.obtenerEstadisticas.mockReturnValue(
      of(mensual)
    );

    component.cambiarPeriodo('all');

    expect(component.periodo()).toBe('all');

    expect(servicio.obtenerEstadisticas)
      .toHaveBeenLastCalledWith('all');

    expect(component.estadisticas()).toEqual(mensual);

    expect(emitir).toHaveBeenLastCalledWith(mensual);

    await reiniciar();

    component.estadisticas.set(estadisticas);

    component.objetivos = {
      kcal_racion: 500,
      proteinas_racion: 40,
      hidratos_racion: 50,
      grasas_racion: 17.75,
    };

    expect(component.obtenerDiferencia('kcal_racion'))
      .toBe(-72);

    expect(component.obtenerDiferencia('proteinas_racion'))
      .toBe(-27.85);

    expect(component.obtenerDiferencia('hidratos_racion'))
      .toBe(6.7);

    expect(component.obtenerDiferencia('grasas_racion'))
      .toBe(0);

    expect(component.obtenerDiferencia('azucares_racion'))
      .toBeNull();

    const resumen = component.obtenerResumen();

    expect(resumen).toHaveLength(4);

    expect(resumen[0]).toEqual({
      clave: 'kcal_racion',
      nombre: 'Calorías',
      unidad: 'kcal',
      diferencia: -72,
    });

    expect(component.formatearDiferencia(6.7))
      .toBe('+6,7');

    expect(component.formatearDiferencia(-27.85))
      .toBe('-27,85');

    expect(component.formatearDiferencia(0))
      .toBe('0');

    // Un objetivo igual a cero es válido.
    component.objetivos = {
      kcal_racion: 0,
    };

    expect(component.obtenerDiferencia('kcal_racion'))
      .toBe(428);

    // Sin información nutricional.
    component.estadisticas.set(null);

    expect(component.obtenerDiferencia('kcal_racion'))
      .toBeNull();

    expect(component.obtenerResumen()).toEqual([]);

    await reiniciar();

    const primera = new Subject<EstadisticasReverse>();
    const segunda = new Subject<EstadisticasReverse>();

    servicio.obtenerEstadisticas.mockReturnValueOnce(
      primera
    );

    component.cargarEstadisticas();

    expect(component.cargando()).toBe(true);
    expect(component.estadisticas()).toBeNull();
    expect(primera.observed).toBe(true);

    // Cambiar el periodo cancela la petición anterior.
    servicio.obtenerEstadisticas.mockReturnValueOnce(
      segunda
    );

    component.cambiarPeriodo('all');

    expect(primera.observed).toBe(false);
    expect(segunda.observed).toBe(true);

    // Destruir el componente cancela la petición.
    component.ngOnDestroy();

    expect(segunda.observed).toBe(false);

    // Error del backend.
    servicio.obtenerEstadisticas.mockReturnValueOnce(
      throwError(() => new Error('Error del servidor'))
    );

    component.cargarEstadisticas();

    expect(component.cargando()).toBe(false);

    expect(component.error()).toBe(
      'No se han podido cargar las estadísticas nutricionales.'
    );

    expect(component.estadisticas()).toBeNull();

    // Reintento satisfactorio.
    servicio.obtenerEstadisticas.mockReturnValueOnce(
      of({
        ...estadisticas,
        periodo: 'all',
      })
    );

    component.cargarEstadisticas();

    expect(component.error()).toBe('');
    expect(component.cargando()).toBe(false);
    expect(component.estadisticas()?.periodo).toBe('all');
  }, 15_000);
});