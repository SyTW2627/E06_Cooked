import { TestBed } from '@angular/core/testing';
import { ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, it, vi } from 'vitest';
import { NutritionEvolution } from './nutrition-evolution';
import { EstadisticasReverse } from '../../models/reverse-estadisticas';

import {
  MEDIAS_PRUEBA as medias,
  prepararComponente,
  simularChart,
  inicializarGrafico,
} from '../../testing/nutrition-test.utils';

describe('NutritionEvolution', () => {

  let component: NutritionEvolution;
  let fixture: ComponentFixture<NutritionEvolution>;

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
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 12));

    fixture = await prepararComponente(NutritionEvolution);
    component = fixture.componentInstance;
  };
  beforeEach(preparar);

  const limpiar = () => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  };
  afterEach(limpiar);

  async function reiniciar() {
    await limpiar();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    await preparar();
  }

  it('genera correctamente las fechas y etiquetas diarias y mensuales, gestiona nutrientes, medias, objetivos y periodos sin datos y crea, actualiza y destruye el gráfico de evolución', async () => {
    const fechasDiarias = [
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
    ];

    expect(component.obtenerFechas())
      .toEqual(fechasDiarias);

    component.estadisticas = estadisticas;

    expect(component.obtenerFechas())
      .toEqual(fechasDiarias);

    const etiquetas = component.obtenerEtiquetas(
      fechasDiarias
    );

    expect(etiquetas).toHaveLength(7);
    expect(etiquetas[0]).toContain('1');
    expect(etiquetas[6]).toContain('7');

    component.estadisticas = {
      ...estadisticas,
      periodo: 'all',
      evolucion: [
        {
          fecha: '2026-10-01',
          preparaciones: 1,
          ...medias,
        },
        {
          fecha: '2026-12-01',
          preparaciones: 2,
          ...medias,
        },
      ],
    };

    const fechasMensuales = [
      '2026-10-01',
      '2026-11-01',
      '2026-12-01',
    ];

    expect(component.obtenerFechas())
      .toEqual(fechasMensuales);

    expect(
      component.obtenerEtiquetas(fechasMensuales)
    ).toHaveLength(3);

    expect(
      component.obtenerEtiquetas(fechasMensuales)[0]
    ).toContain('2026');

    component.estadisticas = {
      ...estadisticas,
      periodo: 'all',
      evolucion: [],
    };

    expect(component.obtenerFechas())
      .toEqual(['2026-12-01']);

    await reiniciar();

    expect(component.tieneDatos).toBe(false);

    component.estadisticas = estadisticas;

    component.objetivos = {
      kcal_racion: 500,
      proteinas_racion: 40,
      grasas_racion: 0,
    };

    const fechas = component.obtenerFechas();

    expect(component.tieneDatos).toBe(true);
    expect(component.unidad).toBe('kcal');

    expect(component.obtenerMedias(fechas)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      428,
    ]);

    expect(component.obtenerObjetivos(fechas))
      .toEqual(Array(7).fill(500));

    component.cambiarNutriente('proteinas_racion');

    expect(component.unidad).toBe('g');

    expect(component.obtenerMedias(fechas)[6])
      .toBe(12.15);

    expect(component.obtenerObjetivos(fechas))
      .toEqual(Array(7).fill(40));

    component.cambiarNutriente('incorrecto');

    expect(component.nutrienteSeleccionado)
      .toBe('proteinas_racion');

    component.cambiarNutriente('grasas_racion');

    expect(component.obtenerObjetivos(fechas))
      .toEqual(Array(7).fill(0));

    component.cambiarNutriente('azucares_racion');

    expect(component.obtenerObjetivos(fechas))
      .toEqual(Array(7).fill(null));

    component.estadisticas = null;

    expect(component.tieneDatos).toBe(false);

    expect(component.obtenerMedias(fechas))
      .toEqual(Array(7).fill(null));

    await reiniciar();

    component.estadisticas = estadisticas;

    component.objetivos = {
      kcal_racion: 500,
      proteinas_racion: 40,
    };

    const { actualizar, destruir, restaurar } = simularChart();

    try {

      inicializarGrafico(component);

      const chart = (component as any).chart;

      expect(chart).toBeDefined();
      expect(chart.config.type).toBe('line');

      expect(chart.data.datasets).toHaveLength(2);

      expect(chart.data.datasets[0].data[6])
        .toBe(428);

      expect(chart.data.datasets[1].data)
        .toEqual(Array(7).fill(500));

      expect(chart.data.datasets[1].pointRadius)
        .toBe(0);


      const tooltip =
        chart.config.options.plugins.tooltip.callbacks.label;

      expect(tooltip({
        parsed: { y: 428 },
        dataset: { label: 'Media histórica' },
      })).toBe('Media histórica: 428 kcal');

      expect(tooltip({
        parsed: { y: null },
        dataset: { label: 'Media histórica' },
      })).toBe('Media histórica: Sin datos');


      component.objetivos = {
        ...component.objetivos,
        kcal_racion: 1000,
      };

      component.ngOnChanges();

      expect(chart.data.datasets[1].data)
        .toEqual(Array(7).fill(1000));

      expect(actualizar)
        .toHaveBeenLastCalledWith('none');


      component.cambiarNutriente('proteinas_racion');

      expect(chart.data.datasets[0].data[6])
        .toBe(12.15);

      expect(chart.data.datasets[1].data[6])
        .toBe(40);

      expect(chart.options.scales.y.title.text)
        .toBe('g');

      component.estadisticas = {
        ...estadisticas,
        periodo: 'all',
        evolucion: [
          {
            fecha: '2026-12-01',
            preparaciones: 2,
            ...medias,
          },
        ],
      };

      component.ngOnChanges();

      expect(chart.data.labels).toHaveLength(1);

      expect(chart.data.datasets[0].data)
        .toEqual([12.15]);

      expect(chart.data.datasets[1].data)
        .toEqual([40]);

      expect(chart.data.datasets[1].pointRadius)
        .toBe(5);

      component.objetivos = {};

      component.ngOnChanges();

      expect(chart.data.datasets[1].data)
        .toEqual([null]);

      component.ngOnDestroy();

      expect(destruir).toHaveBeenCalledOnce();

    } finally {
      restaurar();
    }
  }, 15_000);
});