import { describe, expect, it, vi } from 'vitest';
import {
  ML_POR_CDA,
  ML_POR_CDTA,
  UNIDADES,
  cantidadQueFalta,
  convertir,
  esUnidadValida,
  normalizarUnidad,
  restar,
  sonCompatibles,
  sumar,
} from '../../src/services/unidades.service.js';

describe('constantes de unidades', () => {
  it('lista oficial del formulario y aproximaciones de cucharas (15 ml y 5 ml)', () => {
    expect(UNIDADES).toEqual(['g', 'kg', 'ml', 'l', 'cda', 'cdta', 'ud']);
    expect(ML_POR_CDA).toBe(15);
    expect(ML_POR_CDTA).toBe(5);
  });
});

describe('normalizarUnidad', () => {
  it('', () => {
    for (const [_caso, unidad, esperado] of [
      ['quita espacios y pasa a minúsculas', ' KG ', 'kg'],
      ['solo espacios es null', '   ', null],
      ['algo que no es texto es null', null, null],
    ]) {
      vi.clearAllMocks();

      expect(normalizarUnidad(unidad)).toBe(esperado);
    }
  });
});

describe('esUnidadValida', () => {
  it('→', () => {
    for (const [_caso, unidad, esperado] of [
      ['una unidad oficial, aunque venga sin normalizar', ' Cda ', true],
      ['una unidad desconocida', 'manojo', false],
      ['sin unidad', null, false],
    ]) {
      vi.clearAllMocks();

      expect(esUnidadValida(unidad)).toBe(esperado);
    }
  });
});

describe('sonCompatibles', () => {
  it('y →', () => {
    for (const [_caso, a, b, esperado] of [
      ['masa con masa', 'g', 'kg', true],
      ['la misma unidad (ud)', 'ud', 'ud', true],
      ['masa con volumen', 'g', 'ml', false],
      ['unidades con gramos', 'ud', 'g', false],
      ['una desconocida ni consigo misma', 'manojo', 'manojo', false],
    ]) {
      vi.clearAllMocks();

      expect(sonCompatibles(a, b)).toBe(esperado);
    }
  });
});

describe('convertir', () => {
  it('→ =', () => {
    for (const [cantidad, desde, hacia, esperado] of [
      [250, 'g', 'kg', 0.25],
      [1, 'cda', 'cdta', 3],
      [3, 'ud', 'ud', 3],
    ]) {
      vi.clearAllMocks();

      expect(convertir(cantidad, desde, hacia)).toBe(esperado);
    }
  });

  it('devuelve null con', () => {
    for (const [_caso, cantidad, desde, hacia] of [
      ['unidades no compatibles', 1, 'g', 'ml'],
      ['unidad desconocida', 1, 'manojo', 'manojo'],
      ['cantidad que no es un número', '500', 'g', 'kg'],
    ]) {
      vi.clearAllMocks();

      expect(convertir(cantidad, desde, hacia)).toBeNull();
    }
  });
});

describe('sumar', () => {
  it('', () => {
    for (const [_caso, a, b, esperado] of [
      ['en la unidad del primero, normalizada', { cantidad: 0.5, unidad: ' KG ' }, { cantidad: 300, unidad: 'g' }, { cantidad: 0.8, unidad: 'kg' }],
      ['redondea a 2 decimales', { cantidad: 1, unidad: 'cda' }, { cantidad: 1, unidad: 'cdta' }, { cantidad: 1.33, unidad: 'cda' }],
      ['corrige el error de coma flotante', { cantidad: 0.1, unidad: 'l' }, { cantidad: 0.2, unidad: 'l' }, { cantidad: 0.3, unidad: 'l' }],
    ]) {
      vi.clearAllMocks();

      expect(sumar(a, b)).toEqual(esperado);
    }
  });

  it('devuelve null con', () => {
    for (const [_caso, a, b] of [
      ['unidades no compatibles', { cantidad: 100, unidad: 'g' }, { cantidad: 1, unidad: 'ml' }],
      ['una cantidad vacía', { cantidad: null, unidad: null }, { cantidad: 100, unidad: 'g' }],
    ]) {
      vi.clearAllMocks();

      expect(sumar(a, b)).toBeNull();
    }
  });
});

describe('restar', () => {
  it('', () => {
    for (const [_caso, a, b, esperado] of [
      ['en la unidad del primero', { cantidad: 1, unidad: 'kg' }, { cantidad: 300, unidad: 'g' }, { cantidad: 0.7, unidad: 'kg' }],
      ['puede salir negativo', { cantidad: 200, unidad: 'g' }, { cantidad: 0.5, unidad: 'kg' }, { cantidad: -300, unidad: 'g' }],
    ]) {
      vi.clearAllMocks();

      expect(restar(a, b)).toEqual(esperado);
    }
  });
});

describe('cantidadQueFalta', () => {
  it('no falta nada si (parte 1 de 2)', () => {
    for (const [_caso, necesario, enDespensa] of [
      ['hay de sobra', { cantidad: 200, unidad: 'g' }, { cantidad: 500, unidad: 'g' }],
      ['hay justo lo necesario', { cantidad: 500, unidad: 'g' }, { cantidad: 0.5, unidad: 'kg' }],
      ['lo que falta se queda en 0 al redondear', { cantidad: 1, unidad: 'kg' }, { cantidad: 999.8, unidad: 'g' }],
      ['la despensa no indica cantidad ("tengo sal")', { cantidad: 200, unidad: 'g' }, { cantidad: null, unidad: null }],
      ['las unidades no son comparables', { cantidad: 2, unidad: 'ud' }, { cantidad: 300, unidad: 'g' }],
      ['la unidad es desconocida (manojo)', { cantidad: 1, unidad: 'manojo' }, { cantidad: 1, unidad: 'manojo' }],
    ]) {
      vi.clearAllMocks();

      expect(cantidadQueFalta(necesario, enDespensa)).toBeNull();
    }
  });

  it('no falta nada si (parte 2 de 2)', () => {
    for (const [_caso, necesario, enDespensa] of [
      ['la receta no indica cantidad, aunque NO esté en la despensa', { cantidad: null, unidad: null }, null],
      ['la cantidad de la receta es 0', { cantidad: 0, unidad: 'g' }, null],
      ['la cantidad de la receta es negativa', { cantidad: -5, unidad: 'g' }, null],
      ['la cantidad de la receta es texto y está en la despensa', { cantidad: '500', unidad: 'g' }, { cantidad: 100, unidad: 'g' }],
      ['la cantidad de la receta es texto y NO está en la despensa', { cantidad: '500', unidad: 'g' }, null],
    ]) {
      vi.clearAllMocks();

      expect(cantidadQueFalta(necesario, enDespensa)).toBeNull();
    }
  });

  it('si hay poco, falta la diferencia', () => {
    for (const [_caso, necesario, enDespensa, esperado] of [
      ['en la unidad de la receta', { cantidad: 1, unidad: 'kg' }, { cantidad: 300, unidad: 'g' }, { cantidad: 0.7, unidad: 'kg' }],
      ['redondeado a 2 decimales', { cantidad: 3, unidad: 'cda' }, { cantidad: 20, unidad: 'ml' }, { cantidad: 1.67, unidad: 'cda' }],
    ]) {
      vi.clearAllMocks();

      expect(cantidadQueFalta(necesario, enDespensa)).toEqual(esperado);
    }
  });

  it('si no está en la despensa falta todo, con', () => {
    for (const [_caso, necesario, esperado] of [
      ['una unidad oficial', { cantidad: 200, unidad: 'g' }, { cantidad: 200, unidad: 'g' }],
      ['una unidad desconocida', { cantidad: 2, unidad: 'manojo' }, { cantidad: 2, unidad: 'manojo' }],
      ['redondeado a 2 decimales', { cantidad: 0.333, unidad: 'kg' }, { cantidad: 0.33, unidad: 'kg' }],
    ]) {
      vi.clearAllMocks();

      expect(cantidadQueFalta(necesario, null)).toEqual(esperado);
    }
  });
});
