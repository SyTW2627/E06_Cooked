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
  it('suma las kcal de los ingredientes, las divide entre las raciones e ignora los nutrientes null, marca como sin calcular una unidad "ud" sin peso conocido y usa el peso por unidad cuando se conoce', () => {
    {
      const r = calcularNutricion([leche, manzana], 2);

      expect(r.total.kcal).toBe(217);
      expect(r.por_racion.kcal).toBe(108);
      expect(r.total.azucares_g).toBe(15.8);
    }

    vi.clearAllMocks();

    {
      const r = calcularNutricion([manzana, huevos], 1);

      expect(r.sin_calcular).toEqual(['Huevos']);
    }

    vi.clearAllMocks();

    {
      const r = calcularNutricion([{ ...huevos, gramos_por_unidad: 50 }], 1);

      expect(r.total.kcal).toBe(143);
    }
  });

  it('convierte a gramos', () => {
    for (const [unidad, cantidad, kcal] of [
      ['kg', 0.5, 500],
      ['cda', 2, 30],
    ]) {
      vi.clearAllMocks();

      const r = calcularNutricion([{ ...manzana, kcal_100g: 100, cantidad, unidad }], 1);

      expect(r.total.kcal).toBe(kcal);
    }
  });

  it('no cuenta un ingrediente sin cantidad', () => {
    const r = calcularNutricion([manzana, { nombre: 'Sal', cantidad: null }], 1);

    expect(r.sin_calcular).toEqual([]);
    expect(r.total.kcal).toBe(89);
  });
});

describe('calcularIngredientesNuevos', () => {
  const respuesta = (datos, ok = true) => ({ ok, json: async () => datos, text: async () => '' });

  const preparar = () => {
    vi.resetAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
  }

  it('no llama a las APIs si el ingrediente ya está en la base de datos, obtiene los nutrientes de un ingrediente nuevo, guarda el ingrediente sin nutrientes si USDA no da kcal y lanza INGREDIENTE_NO_EXISTE si USDA no lo reconoce', async () => {
    {
      const fetchSimulado = vi.fn();
      vi.stubGlobal('fetch', fetchSimulado);
      pool.query.mockResolvedValueOnce({ rows: [{}] });

      const nuevos = await calcularIngredientesNuevos([{ nombre: 'Leche' }]);

      expect(nuevos.size).toBe(0);
      expect(fetchSimulado).not.toHaveBeenCalled();
    }

    reiniciar();

    {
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
    }

    reiniciar();

    {
      vi.stubGlobal('fetch', vi.fn()
        .mockResolvedValueOnce(respuesta({ translations: [{ text: 'Apple' }] }))
        .mockResolvedValueOnce(respuesta({ foods: [{ fdcId: 1, description: 'Apples, raw', foodNutrients: [] }] })));
      pool.query.mockResolvedValueOnce({ rows: [] });

      const nuevos = await calcularIngredientesNuevos([{ nombre: 'Manzana' }]);

      expect(nuevos.get('manzana')).toEqual({});
    }

    reiniciar();

    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(respuesta({ translations: [{ text: 'Xyzzy' }] }))
      .mockResolvedValueOnce(respuesta({ foods: [] })));
    pool.query.mockResolvedValueOnce({ rows: [] });

    await expect(calcularIngredientesNuevos([{ nombre: 'Xyzzy' }]))
      .rejects.toMatchObject({ codigo: 'INGREDIENTE_NO_EXISTE' });
  });

  it('entre las coincidencias de USDA elige la de kcal mediana, aunque las kcal vengan como "Energy", lanza INGREDIENTE_NO_EXISTE si ninguna descripción de USDA coincide con el nombre traducido y lanza SERVICIO_NO_DISPONIBLE si falla una API', async () => {
    const fetchSimulado = vi.fn()
      .mockResolvedValueOnce(respuesta({ translations: [{ text: 'Apple juice' }] }))
      .mockResolvedValueOnce(respuesta({
        foods: [
          { fdcId: 1, description: 'Apple, juice, canned', foodNutrients: [{ nutrientId: 1008, value: 46 }] },
          {
            fdcId: 2,
            description: 'Beverages, apple juice',
            foodNutrients: [
              { nutrientName: 'Energy', unitName: 'KCAL', value: 50 },
              { nutrientName: 'Protein', value: 0.1 },
            ],
          },
          { fdcId: 3, description: 'Apple, juice, frozen', foodNutrients: [{ nutrientId: 1008, value: 60 }] },
        ],
      }))
      .mockRejectedValueOnce(new Error('sin conexión'));
    vi.stubGlobal('fetch', fetchSimulado);
    pool.query.mockResolvedValueOnce({ rows: [] });

    const nuevos = await calcularIngredientesNuevos([{ nombre: 'Zumo de manzana' }]);

    expect(nuevos.get('zumo de manzana')).toEqual({
      kcal_100g: 50,
      proteinas_100g: 0.1,
      hidratos_100g: null,
      azucares_100g: null,
      grasas_100g: null,
      gramos_por_unidad: null,
    });
    expect(fetchSimulado).toHaveBeenCalledTimes(3);
    expect(fetchSimulado.mock.calls[2][0]).toContain('/food/2?');

    reiniciar();

    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(respuesta({ translations: [{ text: 'Apple juice' }] }))
      .mockResolvedValueOnce(respuesta({
        foods: [{ fdcId: 4, description: 'Candies, chocolate', foodNutrients: [{ nutrientId: 1008, value: 500 }] }],
      })));
    pool.query.mockResolvedValueOnce({ rows: [] });

    await expect(calcularIngredientesNuevos([{ nombre: 'Zumo de manzana' }]))
      .rejects.toMatchObject({ codigo: 'INGREDIENTE_NO_EXISTE', ingrediente: 'Zumo de manzana' });

    reiniciar();

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(respuesta({}, false)));
    pool.query.mockResolvedValueOnce({ rows: [] });

    await expect(calcularIngredientesNuevos([{ nombre: 'Manzana' }]))
      .rejects.toMatchObject({ codigo: 'SERVICIO_NO_DISPONIBLE' });
  });
});