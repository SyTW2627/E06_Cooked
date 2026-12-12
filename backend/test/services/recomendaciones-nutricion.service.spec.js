import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  query: vi.fn(),
  preferencias: vi.fn(),
  recomendar: vi.fn(),
}));

vi.mock('../../src/db.js', () => ({
  pool: { query: simulados.query },
}));

vi.mock('../../src/services/preferencias.service.js', () => ({
  obtenerPreferencias: simulados.preferencias,
}));

vi.mock('../../src/services/recomendador.service.js', () => ({
  recomendar: simulados.recomendar,
}));

import {
  obtenerRecomendaciones,
} from '../../src/services/recomendaciones.service.js';

// pg ya devuelve los float8 como número (o null).
function receta(id, cambios = {}) {
  return {
    id: String(id),
    autor_id: '20',
    titulo: `Receta ${id}`,
    imagen_url: null,
    dificultad: 'facil',
    tiempo_preparacion_min: '20',
    valoracion_media: '4',
    num_resenas: '1',
    kcal_racion: '350',
    proteinas_racion: 22.5,
    hidratos_racion: 30,
    grasas_racion: 10.4,
    categorias: ['2'],
    ingredientes: ['10'],
    ...cambios,
  };
}

describe('obtenerRecomendaciones: datos nutricionales', () => {
  const preparar = () => {
    vi.resetAllMocks();

    simulados.preferencias.mockResolvedValue({
      categorias_favoritas: [],
      ingredientes_excluidos: [],
    });
    simulados.recomendar.mockReturnValue([]);
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
  }

  it('pide y pasa a recomendar los tres nutrientes por ración', async () => {
    for (const [_caso, cambios, esperado] of [
      ['con valor', {}, { proteinas_racion: 22.5, hidratos_racion: 30, grasas_racion: 10.4 }],
      ['vacíos', { proteinas_racion: null, hidratos_racion: null, grasas_racion: null },
        { proteinas_racion: null, hidratos_racion: null, grasas_racion: null }],
    ]) {
      reiniciar();

      simulados.query
        .mockResolvedValueOnce({ rows: [receta(1, cambios)] })
        .mockResolvedValueOnce({ rows: [] });

      await obtenerRecomendaciones(7, { filtros: { proteinasMin: 20 } });

      const consulta = simulados.query.mock.calls[0][0];
      expect(consulta).toContain('n.proteinas_racion::float8 AS proteinas_racion');
      expect(consulta).toContain('n.hidratos_racion::float8 AS hidratos_racion');
      expect(consulta).toContain('n.grasas_racion::float8 AS grasas_racion');

      const { recetas, filtros } = simulados.recomendar.mock.calls[0][0];
      expect(recetas[0]).toMatchObject(esperado);
      expect(filtros).toEqual({ proteinasMin: 20 });
    }
  });
});
