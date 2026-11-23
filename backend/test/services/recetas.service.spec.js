import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  query: vi.fn(),
  connect: vi.fn(),
  calcularIngredientesNuevos: vi.fn(),
}));

vi.mock('../../src/db.js', () => ({
  pool: {
    query: simulados.query,
    connect: simulados.connect,
  },
}));

// Conserva el cálculo nutricional real y simula las llamadas externas.
vi.mock(
  '../../src/services/ingredientes.service.js',
  async (importOriginal) => ({
    ...(await importOriginal()),
    calcularIngredientesNuevos: simulados.calcularIngredientesNuevos,
  })
);

import {
  crearReceta,
  editarReceta,
  eliminarReceta,
  listarRecetas,
  obtenerReceta,
  recalcularNutricionReceta,
} from '../../src/services/recetas.service.js';

beforeEach(() => vi.resetAllMocks());

describe('listarRecetas', () => {
  it('aplica los filtros, escapa el texto y calcula el desplazamiento de la página', async () => {
    simulados.query
      .mockResolvedValueOnce({ rows: [{ total: 20 }] })
      .mockResolvedValueOnce({ rows: [{ id: 1 }] });

    const resultado = await listarRecetas({
      q: 'a_b',
      categorias: [2],
      tiempoMax: 30,
      kcalMax: 500,
      pagina: 3,
      limite: 8,
    });

    expect(simulados.query).toHaveBeenNthCalledWith(
      1,
      expect.any(String),
      ['%a\\_b%', 30, 500, 2]
    );

    expect(simulados.query).toHaveBeenNthCalledWith(
      2,
      expect.any(String),
      ['%a\\_b%', 30, 500, 2, 8, 16]
    );

    expect(resultado).toEqual({
      items: [{ id: 1 }],
      total: 20,
      pagina: 3,
      limite: 8,
    });
  });
});

describe('obtenerReceta', () => {
  it('devuelve null si la receta no existe', async () => {
    simulados.query.mockResolvedValueOnce({ rows: [] });

    expect(await obtenerReceta(99)).toBeNull();
  });

  it('devuelve la receta con su autor, sus ingredientes y su nutrición', async () => {
    simulados.query
      .mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            raciones: 2,
            autor_id: 7,
            nombre_visible: 'Ismael',
            avatar_url: null,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            nombre: 'Leche',
            cantidad: 200,
            unidad: 'ml',
            kcal_100g: 64,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 54,
            numero: 1,
            instruccion: 'Mezclar',
            temporizador_segundos: null,
            imagen_url: '/api/recetas/1/pasos/54/imagen',
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ id: 2, nombre: 'Bebidas' }],
      });

    const resultado = await obtenerReceta(1);

    expect(resultado.autor).toEqual({
      id: 7,
      nombre_visible: 'Ismael',
      avatar_url: null,
    });

    expect(resultado.nutricion.por_racion.kcal).toBe(64);

    expect(resultado.pasos).toEqual([
      {
        id: 54,
        numero: 1,
        instruccion: 'Mezclar',
        temporizador_segundos: null,
        imagen_url: '/api/recetas/1/pasos/54/imagen',
      },
    ]);
  });
});

describe('eliminarReceta', () => {
  it.each([
    ['no hay receta', [], 'no_existe'],
    [
      'el usuario no es el autor',
      [{ autor_id: 8 }],
      'no_propietario',
    ],
    [
      'el usuario es el autor',
      [{ autor_id: 7 }],
      'eliminada',
    ],
  ])(
    'devuelve el resultado correcto cuando %s',
    async (_caso, rows, esperado) => {
      simulados.query.mockResolvedValue({ rows });

      expect(await eliminarReceta(1, 7)).toBe(esperado);
    }
  );
});

describe('crearReceta', () => {
  const datos = {
    titulo: 'Batido',
    descripcion: null,
    raciones: 2,
    tiempo_preparacion_min: 5,
    dificultad: 'facil',
    pasos: ['Mezclar'],
    categorias: [2],
    ingredientes: [
      {
        nombre: 'leche',
        cantidad: 200,
        unidad: 'ml',
      },
    ],
  };

  let client;

  beforeEach(() => {
    client = {
      query: vi.fn(),
      release: vi.fn(),
    };

    simulados.connect.mockResolvedValue(client);
    simulados.calcularIngredientesNuevos.mockResolvedValue(new Map());

    client.query.mockImplementation(async (sql) => {
      if (sql.includes('INSERT INTO recetas (')) {
        return { rows: [{ id: 42 }] };
      }

            if (/SELECT\s+id\s+FROM\s+(?:public\.)?ingredientes\b/i.test(sql)) {
        return { rows: [{ id: 5 }] };
      }

      if (sql.includes('SELECT raciones')) {
        return { rows: [{ raciones: 2 }] };
      }

      if (/INSERT INTO (?:public\.)?pasos_receta\b/i.test(sql)) {
        return { rows: [{ id: 54 }] };
      }

      return { rows: [] };
    });
  });

  it('guarda la receta en una transacción y devuelve su id', async () => {
    expect(await crearReceta(7, datos)).toBe(42);

    expect(client.query).toHaveBeenCalledWith(
      expect.stringMatching(
        /INSERT INTO (?:public\.)?pasos_receta\b/i
      ),
      [42, 1, 'Mezclar', null]
    );

    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('recetas_nutricion'),
      expect.any(Array)
    );

    expect(client.query).toHaveBeenLastCalledWith('COMMIT');
    expect(client.release).toHaveBeenCalled();
  });

  it('deshace la transacción si algo falla', async () => {
    const error = new Error('Fallo');

    client.query.mockImplementation(async (sql) => {
      if (sql.includes('INSERT INTO recetas (')) {
        throw error;
      }

      return { rows: [] };
    });

    await expect(crearReceta(7, datos)).rejects.toBe(error);

    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalled();
  });
});

describe('editarReceta', () => {
  const datos = {
    titulo: 'Batido',
    descripcion: null,
    raciones: 2,
    tiempo_preparacion_min: 5,
    dificultad: 'facil',
    pasos: ['Mezclar'],
    categorias: [2],
    ingredientes: [
      {
        nombre: 'leche',
        cantidad: 200,
        unidad: 'ml',
      },
    ],
  };

  let client;

  beforeEach(() => {
    client = {
      query: vi.fn(),
      release: vi.fn(),
    };

    simulados.connect.mockResolvedValue(client);

    simulados.calcularIngredientesNuevos.mockResolvedValue(
      new Map([['leche', { kcal_100g: 64 }]])
    );

    client.query.mockImplementation(async (sql) => {
      if (/SELECT\s+id\s+FROM\s+(?:public\.)?ingredientes\b/i.test(sql)) {
        return { rows: [{ id: 5 }] };
      }

      if (sql.includes('SELECT raciones')) {
        return { rows: [{ raciones: 2 }] };
      }

      if (/INSERT INTO (?:public\.)?pasos_receta\b/i.test(sql)) {
        return { rows: [{ id: 54 }] };
      }

      return { rows: [] };
    });
  });

  it.each([
    ['no hay receta', [], 'no_existe'],
    [
      'el usuario no es el autor',
      [{ autor_id: 8 }],
      'no_propietario',
    ],
  ])(
    'no edita nada cuando %s',
    async (_caso, rows, esperado) => {
      simulados.query.mockResolvedValue({ rows });

      expect(await editarReceta(1, 7, datos)).toBe(esperado);
      expect(simulados.connect).not.toHaveBeenCalled();
    }
  );

  it('actualiza la receta y excluye del borrado los pasos guardados', async () => {
    simulados.query.mockResolvedValue({
      rows: [{ autor_id: 7 }],
    });

    expect(await editarReceta(1, 7, datos)).toBe('editada');

    expect(client.query).toHaveBeenCalledWith(
      expect.stringMatching(
        /INSERT INTO (?:public\.)?pasos_receta\b/i
      ),
      [1, 1, 'Mezclar', null]
    );

    expect(client.query).toHaveBeenCalledWith(
      expect.stringMatching(
        /DELETE FROM (?:public\.)?pasos_receta\s+WHERE receta_id = \$1\s+AND NOT\s*\(id\s*=\s*ANY\(\$2::bigint\[\]\)\)/i
      ),
      [1, [54]]
    );

    expect(client.query).toHaveBeenLastCalledWith('COMMIT');
    expect(client.release).toHaveBeenCalled();
  });

  it('deshace la transacción si algo falla', async () => {
    const error = new Error('Fallo');

    simulados.query.mockResolvedValue({
      rows: [{ autor_id: 7 }],
    });

    client.query.mockImplementation(async (sql) => {
      if (sql.includes('UPDATE recetas')) {
        throw error;
      }

      return { rows: [] };
    });

    await expect(editarReceta(1, 7, datos)).rejects.toBe(error);

    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalled();
  });
});

describe('recalcularNutricionReceta', () => {
  it('guarda la nutrición por ración de la receta', async () => {
    const client = {
      query: vi.fn(),
    };

    client.query
      .mockResolvedValueOnce({
        rows: [{ raciones: 2 }],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            nombre: 'Leche',
            cantidad: 200,
            unidad: 'ml',
            kcal_100g: 64,
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] });

    await recalcularNutricionReceta(client, 1);

    expect(client.query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('recetas_nutricion'),
      [1, 64, null, null, null, null]
    );
  });
});