import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Chart } from 'chart.js';
import { vi } from 'vitest';

export const MEDIAS_PRUEBA = {
  kcal_racion: 428,
  proteinas_racion: 12.15,
  hidratos_racion: 56.7,
  grasas_racion: 17.75,
  azucares_racion: 4.25,
};

export async function prepararComponente<T>(
  componente: Type<T>
) {
  await TestBed.configureTestingModule({
    imports: [componente],
  }).compileComponents();

  return TestBed.createComponent(componente);
}

export function simularChart() {
  const actualizar = vi.spyOn(
    Chart.prototype,
    'update'
  ).mockImplementation(() => {});

  const destruir = vi.spyOn(
    Chart.prototype,
    'destroy'
  ).mockImplementation(() => {});

  return {
    actualizar,
    destruir,
    restaurar: () => {
      actualizar.mockRestore();
      destruir.mockRestore();
    },
  };
}

export function inicializarGrafico(componente: {
  ngOnChanges(): void;
  ngOnDestroy(): void;
  ngAfterViewInit(): void;
  canvas: { nativeElement: HTMLCanvasElement };
}): void {
  componente.ngOnChanges();
  componente.ngOnDestroy();

  componente.canvas = {
    nativeElement: document.createElement('canvas'),
  };

  componente.ngAfterViewInit();
}