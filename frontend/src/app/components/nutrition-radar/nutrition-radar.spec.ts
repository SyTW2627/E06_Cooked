import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Chart } from 'chart.js';
import { NutritionRadar } from './nutrition-radar';

describe('NutritionRadar', () => {

  let component: NutritionRadar;
  let fixture: ComponentFixture<NutritionRadar>;

  const medias = {
    kcal_racion: 428,
    proteinas_racion: 12.15,
    hidratos_racion: 56.7,
    grasas_racion: 17.75,
    azucares_racion: 4.25,
  };

  const objetivos = {
    kcal_racion: 500,
    proteinas_racion: 40,
    hidratos_racion: 50,
    grasas_racion: 15,
    azucares_racion: 5,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NutritionRadar],
    }).compileComponents();

    fixture = TestBed.createComponent(NutritionRadar);
    component = fixture.componentInstance;
  });

  it('calcula las escalas adaptativas y normaliza los nutrientes', () => {

    component.medias = medias;
    component.objetivos = objetivos;

    expect(component.tieneDatos).toBe(true);

    const maximos = component.nutrientes.map(
      (_, indice) => component.obtenerMaximo(indice)
    );

    expect(maximos).toEqual([
      600,
      50,
      70,
      30,
      20,
    ]);

    expect(component.normalizar(300, 600)).toBe(50);
    expect(component.normalizar(0, 600)).toBe(0);
    expect(component.normalizar(null, 600)).toBeNull();
    expect(component.normalizar(undefined, 600)).toBeNull();

    const datosMedia = component.obtenerDatos('media');
    const datosObjetivo = component.obtenerDatos('objetivo');

    expect(datosMedia[0]).toBeCloseTo(71.33, 2);
    expect(datosMedia[1]).toBeCloseTo(24.3, 2);
    expect(datosMedia[2]).toBeCloseTo(81, 2);
    expect(datosMedia[3]).toBeCloseTo(59.17, 2);
    expect(datosMedia[4]).toBeCloseTo(21.25, 2);

    expect(datosObjetivo[0]).toBeCloseTo(83.33, 2);
    expect(datosObjetivo[1]).toBeCloseTo(80, 2);
    expect(datosObjetivo[2]).toBeCloseTo(71.43, 2);
    expect(datosObjetivo[3]).toBeCloseTo(50, 2);
    expect(datosObjetivo[4]).toBeCloseTo(25, 2);
  });

  it('gestiona historiales vacíos, objetivos desactivados y valores cero', () => {

    component.medias = null;
    component.objetivos = {
      kcal_racion: 0,
    };

    expect(component.tieneDatos).toBe(false);

    expect(component.obtenerDatos('media')).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);

    expect(component.obtenerDatos('objetivo')).toEqual([
      0,
      null,
      null,
      null,
      null,
    ]);

    expect(component.obtenerMaximo(0)).toBe(300);
    expect(component.obtenerMaximo(1)).toBe(20);

    component.medias = {
      kcal_racion: null,
      proteinas_racion: null,
      hidratos_racion: null,
      grasas_racion: null,
      azucares_racion: null,
    };

    expect(component.tieneDatos).toBe(false);

    component.medias = {
      ...medias,
      kcal_racion: 2500,
    };

    expect(component.obtenerMaximo(0)).toBe(3000);
    expect(component.obtenerDatos('media')[0])
      .toBeCloseTo(83.33, 2);
  });

  it('crea, actualiza y destruye el gráfico nutricional', () => {
    component.medias = medias;
    component.objetivos = objetivos;

    const inicializar = vi.spyOn(
      Chart.prototype as any,
      '_initialize'
    ).mockImplementation(function (this: Chart) {
      return this;
    });

    const actualizar = vi.spyOn(
      Chart.prototype,
      'update'
    ).mockImplementation(() => {});

    const destruir = vi.spyOn(
      Chart.prototype,
      'destroy'
    ).mockImplementation(() => {});

    try {
      component.ngOnChanges();
      component.ngOnDestroy();

      component.canvas = {
        nativeElement: document.createElement('canvas'),
      };

      component.ngAfterViewInit();

      const chart = (component as any).chart;

      expect(chart).toBeDefined();
      expect(chart.config.type).toBe('radar');

      expect(chart.data.datasets).toHaveLength(2);

      expect(chart.data.datasets[0].data)
        .toEqual(component.obtenerDatos('media'));

      expect(chart.data.datasets[1].data)
        .toEqual(component.obtenerDatos('objetivo'));

      expect(chart.data.datasets[1].fill).toBe(true);

      const etiquetas =
        chart.config.options.scales.r.pointLabels.callback;

      expect(etiquetas('Calorías', 0))
        .toEqual(['Calorías', '600 kcal']);

      expect(etiquetas('Proteínas', 1))
        .toEqual(['Proteínas', '50 g']);

      const tooltip =
        chart.config.options.plugins.tooltip.callbacks.label;

      expect(tooltip({
        dataIndex: 0,
        datasetIndex: 0,
        dataset: { label: 'Media histórica' },
      })).toBe('Media histórica: 428 kcal');

      expect(tooltip({
        dataIndex: 0,
        datasetIndex: 1,
        dataset: { label: 'Objetivo nutricional' },
      })).toBe('Objetivo nutricional: 500 kcal');

      component.objetivos = {
        kcal_racion: 1000,
        proteinas_racion: 60,
      };

      component.ngOnChanges();

      expect(chart.data.datasets[1].data)
        .toEqual(component.obtenerDatos('objetivo'));

      expect(chart.data.datasets[1].fill).toBe(false);

      expect(actualizar).toHaveBeenLastCalledWith('none');

      expect(tooltip({
        dataIndex: 2,
        datasetIndex: 1,
        dataset: { label: 'Objetivo nutricional' },
      })).toBe('Objetivo nutricional: Sin datos');


      component.medias = null;

      component.ngOnChanges();

      expect(chart.data.datasets[0].data).toEqual([
        null,
        null,
        null,
        null,
        null,
      ]);

      component.ngOnDestroy();

      expect(destruir).toHaveBeenCalledOnce();

    } finally {
      inicializar.mockRestore();
      actualizar.mockRestore();
      destruir.mockRestore();
    }
  });
});