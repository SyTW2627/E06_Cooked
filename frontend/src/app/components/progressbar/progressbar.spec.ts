import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ProgressBar } from './progressbar';

describe('ProgressBar', () => {
  function barra(actual: number, total: number): ProgressBar {
    const componente = new ProgressBar();
    componente.actual = actual;
    componente.total = total;
    return componente;
  }

  describe('valores por defecto', () => {
    it('empieza en 0 de 1, con el color verde por defecto', () => {
      const componente = new ProgressBar();

      expect(componente.actual).toBe(0);
      expect(componente.total).toBe(1);
      expect(componente.color).toBe('#1fc535');
      expect(componente.porcentaje).toBe(0);
    });
  });

  describe('porcentaje', () => {
    it.each([
      [0, 1, 0],
      [1, 2, 50],
      [3, 4, 75],
      [0.5, 2, 25],
      [5, 5, 100],
      [7, 10, 70],
    ])('con %d de %d da el %d %%', (actual, total, esperado) => {
      expect(barra(actual, total).porcentaje).toBe(esperado);
    });

    it('conserva los decimales', () => {
      expect(barra(1, 3).porcentaje).toBeCloseTo(33.33, 2);
    });

    it('no pasa de 100 si lo actual supera el total', () => {
      expect(barra(12, 10).porcentaje).toBe(100);
    });

    it('no baja de 0 si lo actual es negativo', () => {
      expect(barra(-3, 10).porcentaje).toBe(0);
    });

    it.each([
      [0, 0],
      [5, 0],
      [5, -2],
    ])('con total %d y actual %d devuelve 0 en lugar de dividir', (actual, total) => {
      expect(barra(actual, total).porcentaje).toBe(0);
    });

    it('se recalcula al cambiar los valores', () => {
      const componente = barra(1, 4);
      expect(componente.porcentaje).toBe(25);

      componente.actual = 3;
      expect(componente.porcentaje).toBe(75);

      componente.total = 6;
      expect(componente.porcentaje).toBe(50);
    });
  });

  describe('entradas del componente', () => {
    it('recibe actual, total y color por sus inputs', () => {
      const fixture = TestBed.createComponent(ProgressBar);
      fixture.componentRef.setInput('actual', 2);
      fixture.componentRef.setInput('total', 8);
      fixture.componentRef.setInput('color', '#ff0000');

      fixture.detectChanges();

      expect(fixture.componentInstance.actual).toBe(2);
      expect(fixture.componentInstance.total).toBe(8);
      expect(fixture.componentInstance.color).toBe('#ff0000');
      expect(fixture.componentInstance.porcentaje).toBe(25);
    });
  });
});