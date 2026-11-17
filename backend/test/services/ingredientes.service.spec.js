import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/db.js', () => ({
  pool: { query: vi.fn() },
}));

import { pool } from '../../src/db.js';
import {
  calcularIngredientesNuevos,
  calcularNutricion,
} from '../../src/services/ingredientes.service.js';

const leche = { nombre: 'Leche', cantidad: 200, unidad: 'ml', kcal_100g: 64, azucares_100g: null };
const manzana = { nombre: 'Manzana', cantidad: 150, unidad: 'g', kcal_100g: 59, azucares_100g: 10.5 };
const huevos = { nombre: 'Huevos', cantidad: 2, unidad: 'ud', kcal_100g: 143, gramos_por_unidad: null };

describe('calcularNutricion', () => {
  it('suma las kcal de los ingredientes y las divide entre las raciones', () => {
    const r = calcularNutricion([leche, manzana], 2);

    expect(r.total.kcal).toBe(217);
    expect(r.por_racion.kcal).toBe(108);
  });

  it('ignora los nutrientes null al sumar', () => {
    const r = calcularNutricion([leche, manzana], 1);

    expect(r.total.azucares_g).toBe(15.8);
  });

  it('marca como sin calcular una unidad "ud" sin peso conocido', () => {
    const r = calcularNutricion([manzana, huevos], 1);

    expect(r.sin_calcular).toEqual(['Huevos']);
  });

  it('usa el peso por unidad cuando se conoce', () => {
    const r = calcularNutricion([{ ...huevos, gramos_por_unidad: 50 }], 1);

    expect(r.total.kcal).toBe(143);
  });

  it.each([
    ['kg', 0.5, 500],
    ['cda', 2, 30],
  ])('convierte %s a gramos', (unidad, cantidad, kcal) => {
    const r = calcularNutricion([{ ...manzana, kcal_100g: 100, cantidad, unidad }], 1);

    expect(r.total.kcal).toBe(kcal);
  });

  it('no cuenta un ingrediente sin cantidad', () => {
    const r = calcularNutricion([manzana, { nombre: 'Sal', cantidad: null }], 1);

    expect(r.sin_calcular).toEqual([]);
    expect(r.total.kcal).toBe(89);
  });
});

describe('calcularIngredientesNuevos', () => {
  const respuesta = (datos, ok = true) => ({ ok, json: async () => datos, text: async () => '' });

  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('no llama a las APIs si el ingrediente ya está en la base de datos', async () => {
    const fetchSimulado = vi.fn();
    vi.stubGlobal('fetch', fetchSimulado);
    pool.query.mockResolvedValueOnce({ rows: [{}] });

    const nuevos = await calcularIngredientesNuevos([{ nombre: 'Leche' }]);

    expect(nuevos.size).toBe(0);
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it('obtiene los nutrientes de un ingrediente nuevo', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(respuesta({ translations: [{ text: 'Apple' }] }))
      .mockResolvedValueOnce(respuesta({
        foods: [{
          fdcId: 1,
          description: 'Apples, raw',
          foodNutrients: [{ nutrientId: 1008, value: 52 }],
        }],
      }))
      .mockResolvedValueOnce(respuesta({ foodPortions: [{ portionDescription: '1 medium', amount: 1, gramWeight: 182 }] })));
    pool.query.mockResolvedValueOnce({ rows: [] });

    const nuevos = await calcularIngredientesNuevos([{ nombre: 'Manzana' }]);

    expect(nuevos.get('manzana')).toMatchObject({ kcal_100g: 52, gramos_por_unidad: 182 });
  });

  it('guarda el ingrediente sin nutrientes si USDA no da kcal', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(respuesta({ translations: [{ text: 'Apple' }] }))
      .mockResolvedValueOnce(respuesta({ foods: [{ fdcId: 1, description: 'Apples, raw', foodNutrients: [] }] })));
    pool.query.mockResolvedValueOnce({ rows: [] });

    const nuevos = await calcularIngredientesNuevos([{ nombre: 'Manzana' }]);

    expect(nuevos.get('manzana')).toEqual({});
  });

  it('lanza INGREDIENTE_NO_EXISTE si USDA no lo reconoce', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(respuesta({ translations: [{ text: 'Xyzzy' }] }))
      .mockResolvedValueOnce(respuesta({ foods: [] })));
    pool.query.mockResolvedValueOnce({ rows: [] });

    await expect(calcularIngredientesNuevos([{ nombre: 'Xyzzy' }]))
      .rejects.toMatchObject({ codigo: 'INGREDIENTE_NO_EXISTE' });
  });

  it('lanza SERVICIO_NO_DISPONIBLE si falla una API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(respuesta({}, false)));
    pool.query.mockResolvedValueOnce({ rows: [] });

    await expect(calcularIngredientesNuevos([{ nombre: 'Manzana' }]))
      .rejects.toMatchObject({ codigo: 'SERVICIO_NO_DISPONIBLE' });
  });
});