import { describe, expect, it } from 'vitest';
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
  it.each([
    ['quita espacios y pasa a minúsculas', ' KG ', 'kg'],
    ['solo espacios es null', '   ', null],
    ['algo que no es texto es null', null, null],
  ])('%s', (_caso, unidad, esperado) => {
    expect(normalizarUnidad(unidad)).toBe(esperado);
  });
});

describe('esUnidadValida', () => {
  it.each([
    ['una unidad oficial, aunque venga sin normalizar', ' Cda ', true],
    ['una unidad desconocida', 'manojo', false],
    ['sin unidad', null, false],
  ])('%s → %s', (_caso, unidad, esperado) => {
    expect(esUnidadValida(unidad)).toBe(esperado);
  });
});

describe('sonCompatibles', () => {
  it.each([
    ['masa con masa', 'g', 'kg', true],
    ['volumen con cucharas', 'cda', 'l', true],
    ['la misma unidad (ud)', 'ud', 'ud', true],
    ['masa con volumen', 'g', 'ml', false],
    ['unidades con gramos', 'ud', 'g', false],
    ['una desconocida ni consigo misma', 'manojo', 'manojo', false],
  ])('%s: %s y %s → %s', (_caso, a, b, esperado) => {
    expect(sonCompatibles(a, b)).toBe(esperado);
  });
});

describe('convertir', () => {
  it.each([
    [250, 'g', 'kg', 0.25],
    [1, 'cda', 'cdta', 3],
    [3, 'ud', 'ud', 3],
  ])('%d %s → %s = %d', (cantidad, desde, hacia, esperado) => {
    expect(convertir(cantidad, desde, hacia)).toBe(esperado);
  });

  it.each([
    ['unidades no compatibles', 1, 'g', 'ml'],
    ['unidad desconocida', 1, 'manojo', 'manojo'],
    ['cantidad que no es un número', '500', 'g', 'kg'],
  ])('devuelve null con %s', (_caso, cantidad, desde, hacia) => {
    expect(convertir(cantidad, desde, hacia)).toBeNull();
  });
});

describe('sumar', () => {
  it.each([
    ['en la unidad del primero, normalizada', { cantidad: 0.5, unidad: ' KG ' }, { cantidad: 300, unidad: 'g' }, { cantidad: 0.8, unidad: 'kg' }],
    ['redondea a 2 decimales', { cantidad: 1, unidad: 'cda' }, { cantidad: 1, unidad: 'cdta' }, { cantidad: 1.33, unidad: 'cda' }],
    ['corrige el error de coma flotante', { cantidad: 0.1, unidad: 'l' }, { cantidad: 0.2, unidad: 'l' }, { cantidad: 0.3, unidad: 'l' }],
  ])('%s', (_caso, a, b, esperado) => {
    expect(sumar(a, b)).toEqual(esperado);
  });

  it.each([
    ['unidades no compatibles', { cantidad: 100, unidad: 'g' }, { cantidad: 1, unidad: 'ml' }],
    ['una cantidad vacía', { cantidad: null, unidad: null }, { cantidad: 100, unidad: 'g' }],
  ])('devuelve null con %s', (_caso, a, b) => {
    expect(sumar(a, b)).toBeNull();
  });
});

describe('restar', () => {
  it.each([
    ['en la unidad del primero', { cantidad: 1, unidad: 'kg' }, { cantidad: 300, unidad: 'g' }, { cantidad: 0.7, unidad: 'kg' }],
    ['puede salir negativo', { cantidad: 200, unidad: 'g' }, { cantidad: 0.5, unidad: 'kg' }, { cantidad: -300, unidad: 'g' }],
  ])('%s', (_caso, a, b, esperado) => {
    expect(restar(a, b)).toEqual(esperado);
  });
});

describe('cantidadQueFalta', () => {
  it.each([
    ['hay de sobra', { cantidad: 200, unidad: 'g' }, { cantidad: 500, unidad: 'g' }],
    ['hay justo lo necesario', { cantidad: 500, unidad: 'g' }, { cantidad: 0.5, unidad: 'kg' }],
    ['lo que falta se queda en 0 al redondear', { cantidad: 1, unidad: 'kg' }, { cantidad: 999.8, unidad: 'g' }],
    ['la despensa no indica cantidad ("tengo sal")', { cantidad: 200, unidad: 'g' }, { cantidad: null, unidad: null }],
    ['las unidades no son comparables', { cantidad: 2, unidad: 'ud' }, { cantidad: 300, unidad: 'g' }],
    ['la unidad es desconocida (manojo)', { cantidad: 1, unidad: 'manojo' }, { cantidad: 1, unidad: 'manojo' }],
    ['la receta no indica cantidad, aunque NO esté en la despensa', { cantidad: null, unidad: null }, null],
    ['la cantidad de la receta es 0', { cantidad: 0, unidad: 'g' }, null],
    ['la cantidad de la receta es negativa', { cantidad: -5, unidad: 'g' }, null],
    ['la cantidad de la receta es texto y está en la despensa', { cantidad: '500', unidad: 'g' }, { cantidad: 100, unidad: 'g' }],
    ['la cantidad de la receta es texto y NO está en la despensa', { cantidad: '500', unidad: 'g' }, null],
  ])('no falta nada si %s', (_caso, necesario, enDespensa) => {
    expect(cantidadQueFalta(necesario, enDespensa)).toBeNull();
  });

  it.each([
    ['en la unidad de la receta', { cantidad: 1, unidad: 'kg' }, { cantidad: 300, unidad: 'g' }, { cantidad: 0.7, unidad: 'kg' }],
    ['redondeado a 2 decimales', { cantidad: 3, unidad: 'cda' }, { cantidad: 20, unidad: 'ml' }, { cantidad: 1.67, unidad: 'cda' }],
  ])('si hay poco, falta la diferencia %s', (_caso, necesario, enDespensa, esperado) => {
    expect(cantidadQueFalta(necesario, enDespensa)).toEqual(esperado);
  });

  it.each([
    ['una unidad oficial', { cantidad: 200, unidad: 'g' }, { cantidad: 200, unidad: 'g' }],
    ['una unidad desconocida', { cantidad: 2, unidad: 'manojo' }, { cantidad: 2, unidad: 'manojo' }],
    ['redondeado a 2 decimales', { cantidad: 0.333, unidad: 'kg' }, { cantidad: 0.33, unidad: 'kg' }],
  ])('si no está en la despensa falta todo, con %s', (_caso, necesario, esperado) => {
    expect(cantidadQueFalta(necesario, null)).toEqual(esperado);
  });
});
