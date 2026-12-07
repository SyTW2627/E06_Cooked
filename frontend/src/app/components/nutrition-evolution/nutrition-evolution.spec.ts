import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Chart } from 'chart.js';

import { NutritionEvolution } from './nutrition-evolution';
import { EstadisticasReverse } from '../../models/reverse-estadisticas';

describe('NutritionEvolution', () => {

  let component: NutritionEvolution;
  let fixture: ComponentFixture<NutritionEvolution>;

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

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 12));

    await TestBed.configureTestingModule({
      imports: [NutritionEvolution],
    }).compileComponents();

    fixture = TestBed.createComponent(NutritionEvolution);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('genera correctamente las fechas y etiquetas diarias y mensuales', () => {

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
  });

  it('gestiona nutrientes, medias, objetivos y periodos sin datos', () => {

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
  });

  it('crea, actualiza y destruye el gráfico de evolución', () => {

    component.estadisticas = estadisticas;

    component.objetivos = {
      kcal_racion: 500,
      proteinas_racion: 40,
    };

    const actualizar = vi.spyOn(
      Chart.prototype,
      'update'
    ).mockImplementation(() => {});

    const destruir = vi.spyOn(
      Chart.prototype,
      'destroy'
    ).mockImplementation(() => {});

    try {
      // Ciclo de vida antes de crear la gráfica.
      component.ngOnChanges();
      component.ngOnDestroy();

      component.canvas = {
        nativeElement: document.createElement('canvas'),
      };

      component.ngAfterViewInit();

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

      // Comprobar los tooltips.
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

      // Actualizar los objetivos.
      component.objetivos = {
        ...component.objetivos,
        kcal_racion: 1000,
      };

      component.ngOnChanges();

      expect(chart.data.datasets[1].data)
        .toEqual(Array(7).fill(1000));

      expect(actualizar)
        .toHaveBeenLastCalledWith('none');

      // Cambiar el nutriente.
      component.cambiarNutriente('proteinas_racion');

      expect(chart.data.datasets[0].data[6])
        .toBe(12.15);

      expect(chart.data.datasets[1].data[6])
        .toBe(40);

      expect(chart.options.scales.y.title.text)
        .toBe('g');

      // Cambiar al historial mensual.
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

      // Desactivar el objetivo.
      component.objetivos = {};

      component.ngOnChanges();

      expect(chart.data.datasets[1].data)
        .toEqual([null]);

      // Destruir la gráfica.
      component.ngOnDestroy();

      expect(destruir).toHaveBeenCalledOnce();

    } finally {
      actualizar.mockRestore();
      destruir.mockRestore();
    }
  });
});