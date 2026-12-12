import { describe, expect, it, vi } from 'vitest';
import {
  calcularSimilitudNutricional,
  recomendarReverse,
  PESO_NUTRICIONAL,
  PESO_AFINIDAD,
} from '../../src/services/reverse.service.js';

describe('calcularSimilitudNutricional', () => {

  it('calcula correctamente las coincidencias y diferencias nutricionales, ignora los nutrientes sin objetivo definido, penaliza los nutrientes desconocidos, gestiona correctamente los valores iguales a cero y gestiona valores numéricos devueltos como texto', () => {

        expect(
          calcularSimilitudNutricional(
            { kcal_racion: 500 },
            { kcal_racion: 500 }
          )
        ).toBe(1);

        expect(
          calcularSimilitudNutricional(
            { kcal_racion: 400 },
            { kcal_racion: 500 }
          )
        ).toBeCloseTo(0.8);

        expect(
          calcularSimilitudNutricional(
            { kcal_racion: 400, proteinas_racion: 20 },
            { kcal_racion: 500, proteinas_racion: 40 }
          )
        ).toBeCloseTo(0.65);

    vi.clearAllMocks();


        expect(
          calcularSimilitudNutricional(
            { kcal_racion: 500, grasas_racion: 30 },
            { kcal_racion: 500, grasas_racion: null }
          )
        ).toBe(1);

        expect(
          calcularSimilitudNutricional({}, {})
        ).toBe(0);

    vi.clearAllMocks();


        expect(
          calcularSimilitudNutricional(
            { kcal_racion: 500, proteinas_racion: null },
            { kcal_racion: 500, proteinas_racion: 40 }
          )
        ).toBe(0.5);

    vi.clearAllMocks();


        expect(
          calcularSimilitudNutricional(
            { azucares_racion: 0 },
            { azucares_racion: 0 }
          )
        ).toBe(1);

        expect(
          calcularSimilitudNutricional(
            { azucares_racion: 10 },
            { azucares_racion: 0 }
          )
        ).toBe(0);

    vi.clearAllMocks();


        expect(
          calcularSimilitudNutricional(
            { kcal_racion: '500.00' },
            { kcal_racion: 500 }
          )
        ).toBe(1);
  });

});

describe('recomendarReverse', () => {

  const recetas = [
    {
      id: 1,
      autor_id: 2,
      titulo: 'Pollo con arroz',
      valoracion_media: 4,
      num_resenas: 10,
      categorias: [1],
      ingredientes: [1, 2],
      kcal_racion: 500,
      proteinas_racion: 40,
      grasas_racion: 15,
    },
    {
      id: 2,
      autor_id: 3,
      titulo: 'Pasta carbonara',
      valoracion_media: 5,
      num_resenas: 10,
      categorias: [2],
      ingredientes: [3, 4],
      kcal_racion: 800,
      proteinas_racion: 20,
      grasas_racion: 40,
    },
  ];

  const datos = {
    usuarioId: 1,
    recetas,
    resenas: [],
    objetivos: {
      kcal_racion: 500,
      proteinas_racion: 40,
      grasas_racion: 15,
    },
  };

  it('combina correctamente la similitud nutricional y la afinidad, ordena las recetas por compatibilidad y respeta el límite, respeta las preferencias y los filtros nutricionales y excluye las recetas propias y previamente reseñadas', () => {

        const [resultado] = recomendarReverse(datos);

        const afinidad = ((10 * 4 + 3 * 4.5) / 13) / 5;
        const esperado = 0.7 + 0.3 * afinidad;

        expect(PESO_NUTRICIONAL).toBe(0.7);
        expect(PESO_AFINIDAD).toBe(0.3);

        expect(resultado.puntuacion).toBeCloseTo(esperado);
        expect(resultado.similitudNutricional).toBe(100);
        expect(resultado.afinidad).toBe(Math.round(afinidad * 100));
        expect(resultado.compatibilidad).toBe(Math.round(esperado * 100));
        expect(resultado.motivo).toEqual(expect.any(String));
        expect(resultado.motivo.length).toBeGreaterThan(0);

    vi.clearAllMocks();


        const resultados = recomendarReverse(datos);

        expect(resultados.map(r => r.recetaId)).toEqual([1, 2]);

        const limitados = recomendarReverse({
          ...datos,
          limite: 1,
        });

        expect(limitados.map(r => r.recetaId)).toEqual([1]);

    vi.clearAllMocks();


        const excluidas = recomendarReverse({
          ...datos,
          preferencias: {
            ingredientes_excluidos: [1],
          },
        });

        expect(excluidas.map(r => r.recetaId)).toEqual([2]);

        const filtradas = recomendarReverse({
          ...datos,
          filtros: {
            kcalMax: 600,
          },
        });

        expect(filtradas.map(r => r.recetaId)).toEqual([1]);

    vi.clearAllMocks();


        const propias = recomendarReverse({
          ...datos,
          usuarioId: 2,
        });

        expect(propias.map(r => r.recetaId)).toEqual([2]);

        const resenadas = recomendarReverse({
          ...datos,
          resenas: [
            {
              usuario_id: 1,
              receta_id: 1,
              puntuacion: 5,
            },
          ],
        });

        expect(resenadas.map(r => r.recetaId)).toEqual([2]);
  });

  it('devuelve una lista vacía cuando no existen recetas, gestiona la ausencia de objetivos nutricionales y resuelve los empates mediante el identificador', () => {

        expect(
          recomendarReverse({
            ...datos,
            recetas: [],
          })
        ).toEqual([]);

    vi.clearAllMocks();

    {

          const resultados = recomendarReverse({
            usuarioId: 1,
            recetas,
            resenas: [],
          });

          expect(resultados).toHaveLength(2);
          expect(resultados[0].similitudNutricional).toBe(0);
    }

    vi.clearAllMocks();

    {

          const resultados = recomendarReverse({
            ...datos,
            recetas: [
              { ...recetas[0], id: 2 },
              { ...recetas[0], id: 1 },
            ],
          });

          expect(resultados.map(r => r.recetaId)).toEqual([1, 2]);
    }
  });

});