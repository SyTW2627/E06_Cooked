import { describe, expect, it, vi } from 'vitest';
import {
  BONUS_CATEGORIA_FAVORITA,
  K_VECINOS,
  MINIMO_EN_COMUN,
  MINIMO_VOTOS,
  PESOS,
  UMBRAL_MOTIVO_PERSONAL,
  afinidadReceta,
  calcularIdf,
  desglosarRecomendaciones,
  elegirMotivo,
  perfilUsuario,
  puntuacionPopularidad,
  puntuacionesColaborativo,
  puntuacionesContenido,
  recomendar,
  similitudCoseno,
  similitudUsuarios,
  terminosReceta,
  vectorTfIdf,
} from '../../src/services/recomendador.service.js';

const USUARIO = 1;

function receta(id, datos = {}) {
  return {
    id,
    autor_id: 99,
    tiempo_preparacion_min: 30,
    kcal_racion: 400,
    valoracion_media: 0,
    num_resenas: 0,
    categorias: [],
    ingredientes: [],
    ...datos,
  };
}

function ids(resultado) {
  return resultado.map(r => r.recetaId);
}

describe('constantes acordadas', () => {
  it('mínimo de 3 votos, bonus de 0.5, 2 recetas en común y 5 vecinos, pesos 0,5/0,3/0,2 y umbral de 0,1', () => {
    expect(MINIMO_VOTOS).toBe(3);
    expect(BONUS_CATEGORIA_FAVORITA).toBe(0.5);
    expect(MINIMO_EN_COMUN).toBe(2);
    expect(K_VECINOS).toBe(5);
    expect(PESOS).toEqual({ contenido: 0.5, popularidad: 0.3, colaborativo: 0.2 });
    expect(UMBRAL_MOTIVO_PERSONAL).toBe(0.1);
  });
});

describe('puntuacionPopularidad', () => {
  it('v=, R=, m=, C= →', () => {
    for (const [v, R, m, C, esperado] of [
      [0, 0, 3, 4, 4],
      [3, 5, 3, 4, 4.5],
      [1, 5, 3, 4, 4.25],
      [97, 5, 3, 4, 4.97],
    ]) {
      vi.clearAllMocks();

      expect(puntuacionPopularidad(v, R, m, C)).toBeCloseTo(esperado);
    }
  });
});

describe('recomendar sin historial: filtros', () => {
  it('excluye las recetas que el usuario ya ha reseñado, excluye las recetas propias, excluye las recetas con algún ingrediente excluido (por id) y respeta el tiempo máximo y descarta las recetas sin tiempo conocido', () => {
    {
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [receta(1), receta(2), receta(3)],
        resenas: [
          { usuario_id: USUARIO, receta_id: 2, puntuacion: 5 },
          { usuario_id: 7, receta_id: 3, puntuacion: 4 },
        ],
      });
      expect(ids(resultado)).toEqual([1, 3]);
    }

    vi.clearAllMocks();

    {
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [receta(1, { autor_id: USUARIO }), receta(2)],
        resenas: [],
      });
      expect(ids(resultado)).toEqual([2]);
    }

    vi.clearAllMocks();

    {
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [receta(1, { ingredientes: [5, 12] }), receta(2, { ingredientes: [5] })],
        resenas: [],
        preferencias: { categorias_favoritas: [], ingredientes_excluidos: [12] },
      });
      expect(ids(resultado)).toEqual([2]);
    }

    vi.clearAllMocks();

    {
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [
          receta(1, { tiempo_preparacion_min: 30 }),
          receta(2, { tiempo_preparacion_min: 31 }),
          receta(3, { tiempo_preparacion_min: null }),
        ],
        resenas: [],
        filtros: { tiempoMax: 30 },
      });
      expect(ids(resultado)).toEqual([1]);
    }
  });

  it('respeta las kcal máximas y descarta las recetas sin kcal conocidas y sin filtro de kcal mantiene las recetas sin kcal conocidas', () => {
    {
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [
          receta(1, { kcal_racion: 500 }),
          receta(2, { kcal_racion: 501 }),
          receta(3, { kcal_racion: null }),
        ],
        resenas: [],
        filtros: { kcalMax: 500 },
      });
      expect(ids(resultado)).toEqual([1]);
    }

    vi.clearAllMocks();

    {
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [receta(1, { kcal_racion: null })],
        resenas: [],
      });
      expect(ids(resultado)).toEqual([1]);
    }
  });

  it('respeta las (el límite justo pasa) y descarta las recetas sin ese dato', () => {
    for (const [_filtro, filtros, campo, pasa, noPasa] of [
      ['proteínas mínimas', { proteinasMin: 20 }, 'proteinas_racion', 20, 19.9],
      ['hidratos máximos', { hidratosMax: 30 }, 'hidratos_racion', 30, 30.1],
      ['grasas máximas', { grasasMax: 15 }, 'grasas_racion', 15, 15.1],
    ]) {
      vi.clearAllMocks();

      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [
          receta(1, { [campo]: pasa }),
          receta(2, { [campo]: noPasa }),
          receta(3, { [campo]: null }),
        ],
        resenas: [],
        filtros,
      });
      expect(ids(resultado)).toEqual([1]);
    }
  });

  it('los filtros nutricionales se suman entre sí y con las kcal máximas, sin filtros nutricionales la salida es idéntica a la de antes, aunque falten los datos, respeta el filtro de categoría y devuelve una lista vacía si ninguna receta es compatible', () => {
    {
      const cumple = { kcal_racion: 400, proteinas_racion: 25, hidratos_racion: 20, grasas_racion: 10 };
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [
          receta(1, cumple),
          receta(2, { ...cumple, proteinas_racion: 19 }),
          receta(3, { ...cumple, hidratos_racion: 31 }),
          receta(4, { ...cumple, grasas_racion: 16 }),
          receta(5, { ...cumple, kcal_racion: 501 }),
        ],
        resenas: [],
        filtros: { kcalMax: 500, proteinasMin: 20, hidratosMax: 30, grasasMax: 15 },
      });
      expect(ids(resultado)).toEqual([1]);
    }

    vi.clearAllMocks();

    {
      const recetas = [
        receta(1, { proteinas_racion: null, hidratos_racion: null, grasas_racion: null }),
        receta(2, { proteinas_racion: 5, hidratos_racion: 90, grasas_racion: 40, valoracion_media: 4, num_resenas: 2 }),
      ];
      // Sin proteínas, hidratos ni grasas, como llegaban antes.
      const recetasAntes = recetas.map(({ proteinas_racion, hidratos_racion, grasas_racion, ...resto }) => resto);
      const datos = { usuarioId: USUARIO, resenas: [], filtros: { kcalMax: 500 } };

      const resultado = recomendar({ ...datos, recetas });

      expect(resultado).toEqual(recomendar({ ...datos, recetas: recetasAntes }));
      expect(ids(resultado)).toEqual([2, 1]);
    }

    vi.clearAllMocks();

    {
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [receta(1, { categorias: [2, 4] }), receta(2, { categorias: [3] })],
        resenas: [],
        filtros: { categoria: 4 },
      });
      expect(ids(resultado)).toEqual([1]);
    }

    vi.clearAllMocks();

    {
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [receta(1, { tiempo_preparacion_min: 90 })],
        resenas: [],
        filtros: { tiempoMax: 20 },
      });
      expect(resultado).toEqual([]);
    }
  });

  it('devuelve una lista vacía si no hay recetas', () => {
    expect(recomendar({ usuarioId: USUARIO, recetas: [], resenas: [] })).toEqual([]);
  });
});

describe('recomendar sin historial: orden y resultado', () => {
  it('ordena por popularidad ponderada, no solo por la media, a igual puntuación, desempata por nº de reseñas y después por id, funciona aunque ninguna receta tenga reseñas, devuelve como máximo 6 recetas por defecto y respeta un límite distinto', () => {
    {
      // C = (5·1 + 4.6·20 + 3·10) / 31 ≈ 4.10
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [
          receta(1, { valoracion_media: 5, num_resenas: 1 }),
          receta(2, { valoracion_media: 4.6, num_resenas: 20 }),
          receta(3, { valoracion_media: 3, num_resenas: 10 }),
        ],
        resenas: [],
      });
      expect(ids(resultado)).toEqual([2, 1, 3]);
    }

    vi.clearAllMocks();

    {
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [
          receta(3, { valoracion_media: 4, num_resenas: 2 }),
          receta(1, { valoracion_media: 4, num_resenas: 2 }),
          receta(2, { valoracion_media: 4, num_resenas: 5 }),
        ],
        resenas: [],
      });
      expect(ids(resultado)).toEqual([2, 1, 3]);
    }

    vi.clearAllMocks();

    {
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [receta(2), receta(1)],
        resenas: [],
      });
      expect(resultado).toEqual([
        { recetaId: 1, puntuacion: 0, afinidad: 0, motivo: 'Receta nueva, todavía sin reseñas' },
        { recetaId: 2, puntuacion: 0, afinidad: 0, motivo: 'Receta nueva, todavía sin reseñas' },
      ]);
    }

    vi.clearAllMocks();

    {
      const recetas = [1, 2, 3, 4, 5, 6, 7, 8].map(id => receta(id));
      expect(recomendar({ usuarioId: USUARIO, recetas, resenas: [] })).toHaveLength(6);
    }

    vi.clearAllMocks();

    {
      const recetas = [1, 2, 3].map(id => receta(id));
      const resultado = recomendar({ usuarioId: USUARIO, recetas, resenas: [], limite: 2 });
      expect(ids(resultado)).toEqual([1, 2]);
    }
  });

  it('redondea la puntuación a 2 decimales', () => {
    // receta 1: 0.25·5 + 0.75·4.333… = 4.5 → 0.9; receta 2: 0.4·4 + 0.6·4.333… = 4.2 → 0.84
    const resultado = recomendar({
      usuarioId: USUARIO,
      recetas: [
        receta(1, { valoracion_media: 5, num_resenas: 1 }),
        receta(2, { valoracion_media: 4, num_resenas: 2 }),
      ],
      resenas: [],
    });
    expect(resultado.map(r => r.puntuacion)).toEqual([0.9, 0.84]);
  });

  it('motivo para media con reseñas', () => {
    for (const [media, num, motivo] of [
      [4.5, 12, 'Popular en Cooked: 4,5 de media en 12 reseñas'],
      [4.333, 3, 'Popular en Cooked: 4,3 de media en 3 reseñas'],
      [5, 1, 'Popular en Cooked: 5 de media en 1 reseña'],
      [0, 0, 'Receta nueva, todavía sin reseñas'],
    ]) {
      vi.clearAllMocks();

      const [resultado] = recomendar({
        usuarioId: USUARIO,
        recetas: [receta(1, { valoracion_media: media, num_resenas: num })],
        resenas: [],
      });
      expect(resultado.motivo).toBe(motivo);
    }
  });
});

describe('recomendar sin historial: categorías favoritas', () => {
  // Las dos recetas tienen la misma popularidad: solo cambia la categoría.
  const recetas = [
    receta(1, { valoracion_media: 4, num_resenas: 5, categorias: [3] }),
    receta(2, { valoracion_media: 4, num_resenas: 5, categorias: [2, 7] }),
  ];

  it('suma el bonus si la receta tiene alguna categoría favorita, no suma bonus si no hay categorías favoritas y las favoritas no excluyen las recetas de otras categorías', () => {
    {
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas,
        resenas: [],
        preferencias: { categorias_favoritas: [7], ingredientes_excluidos: [] },
      });
      expect(resultado).toEqual([
        // (4 + 0.5) / 5 = 0.9 y 4 / 5 = 0.8
        { recetaId: 2, puntuacion: 0.9, afinidad: 90, motivo: 'Coincide con tu categoría favorita' },
        { recetaId: 1, puntuacion: 0.8, afinidad: 80, motivo: 'Popular en Cooked: 4 de media en 5 reseñas' },
      ]);
    }

    vi.clearAllMocks();

    {
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas,
        resenas: [],
        preferencias: { categorias_favoritas: [], ingredientes_excluidos: [] },
      });
      expect(resultado.map(r => r.puntuacion)).toEqual([0.8, 0.8]);
      expect(resultado[1].motivo).toBe('Popular en Cooked: 4 de media en 5 reseñas');
    }

    vi.clearAllMocks();

    {
      const resultado = recomendar({
        usuarioId: USUARIO,
        recetas: [receta(1, { categorias: [3] }), receta(2, { categorias: [] })],
        resenas: [],
        preferencias: { categorias_favoritas: [7], ingredientes_excluidos: [] },
      });
      expect(ids(resultado)).toEqual([1, 2]);
    }
  });
});


const R1 = receta(1, { titulo: 'Pasta al pesto', categorias: [4], ingredientes: [7, 8, 5] });
const R2 = receta(2, { titulo: 'Pasta con setas', categorias: [4], ingredientes: [7, 2, 5] });
const R3 = receta(3, { titulo: 'Risotto de setas', categorias: [5], ingredientes: [1, 2, 5] });
const R4 = receta(4, { titulo: 'Ensalada de espinacas', categorias: [9], ingredientes: [16, 15, 5] });
const CATALOGO = [R1, R2, R3, R4];

function resena(receta_id, puntuacion, usuario_id = USUARIO) {
  return { usuario_id, receta_id, puntuacion };
}

describe('contenido: términos e idf', () => {
  it('convierte la receta en términos con prefijo c: (categoría) e i: (ingrediente) y el idf de cada término es ln(N/df): 0 si está en todas, ln 2 en la mitad y ln 4 en una sola', () => {
    expect(terminosReceta(R1)).toEqual(['c:4', 'i:7', 'i:8', 'i:5']);

    vi.clearAllMocks();

    const idf = calcularIdf(CATALOGO);
    expect(idf.get('i:5')).toBeCloseTo(0);
    expect(idf.get('c:4')).toBeCloseTo(Math.log(2));
    expect(idf.get('i:2')).toBeCloseTo(Math.log(2));
    expect(idf.get('i:8')).toBeCloseTo(Math.log(4));
    expect(idf.get('c:5')).toBeCloseTo(Math.log(4));
  });

  it('el vector de una receta tiene como peso el idf de cada término (tf = 1), y 0 si el término no está en el idf', () => {
    const vector = vectorTfIdf(R1, calcularIdf(CATALOGO));
    expect(vector.get('c:4')).toBeCloseTo(Math.log(2));
    expect(vector.get('i:8')).toBeCloseTo(Math.log(4));
    expect(vector.get('i:5')).toBe(0);
    expect(vectorTfIdf(R1, new Map()).get('c:4')).toBe(0);
  });
});

describe('contenido: similitud del coseno', () => {
  const a = new Map([['c:4', 1], ['i:7', 2]]);

  it('dos vectores iguales tienen similitud 1, sin términos en común la similitud es 0, con un vector vacío o de ceros devuelve 0, no NaN y ejemplo del plan: Pasta al pesto vs Pasta con setas ≈ 0,47', () => {
    expect(similitudCoseno(a, a)).toBeCloseTo(1);

    vi.clearAllMocks();

    expect(similitudCoseno(a, new Map([['i:8', 3]]))).toBe(0);

    vi.clearAllMocks();

    expect(similitudCoseno(a, new Map())).toBe(0);
    expect(similitudCoseno(a, new Map([['c:4', 0]]))).toBe(0);

    vi.clearAllMocks();

    const idf = calcularIdf(CATALOGO);
    expect(similitudCoseno(vectorTfIdf(R1, idf), vectorTfIdf(R2, idf))).toBeCloseTo(0.471, 3);
  });
});

describe('contenido: perfil del usuario', () => {
  const idf = calcularIdf(CATALOGO);
  const vectores = new Map(CATALOGO.map(r => [r.id, vectorTfIdf(r, idf)]));

  it('una reseña de pesa', () => {
    for (const [puntuacion, peso] of [
      [5, 2],
      [4, 1],
      [3, 0],
      [2, -1],
      [1, -2],
    ]) {
      vi.clearAllMocks();

      const perfil = perfilUsuario(USUARIO, [resena(1, puntuacion)], vectores);
      expect(perfil.get('i:8') ?? 0).toBeCloseTo(peso * Math.log(4));
    }
  });

  it('ignora las reseñas de otros usuarios y ignora sin fallar una reseña de una receta que no está en el catálogo', () => {
    expect(perfilUsuario(USUARIO, [resena(1, 5, 7)], vectores).size).toBe(0);

    vi.clearAllMocks();

    expect(perfilUsuario(USUARIO, [resena(99, 5)], vectores).size).toBe(0);
  });
});

describe('contenido: puntuacionesContenido', () => {
  it('con 5 a Pasta al pesto, Pasta con setas queda por delante del risotto y la ensalada, que quedan a 0 sin motivo', () => {
    const puntuaciones = puntuacionesContenido({
      usuarioId: USUARIO, recetas: CATALOGO, resenas: [resena(1, 5)],
    });
    expect(puntuaciones.get(2).puntuacion).toBeCloseTo(0.471, 3);
    expect(puntuaciones.get(3).puntuacion).toBe(0);
    expect(puntuaciones.get(4).puntuacion).toBe(0);
    expect(puntuaciones.get(3)).toEqual({ puntuacion: 0, motivo: null });
    expect(puntuaciones.get(4)).toEqual({ puntuacion: 0, motivo: null });
    expect(puntuaciones.get(2).motivo).toBe('Se parece a «Pasta al pesto», que valoraste con 5');
  });

  it('devuelve null (arranque en frío)', () => {
    for (const [_, resenas] of [
      ['sin reseñas', []],
      ['solo reseñas neutrales', [resena(1, 3)]],
      ['solo reseñas negativas', [resena(1, 1), resena(3, 2)]],
      ['solo reseñas de otros usuarios', [resena(1, 5, 7)]],
    ]) {
      vi.clearAllMocks();

      expect(puntuacionesContenido({ usuarioId: USUARIO, recetas: CATALOGO, resenas })).toBeNull();
    }
  });

  it('todas las puntuaciones están entre 0 y 1, aunque haya reseñas negativas, una reseña negativa baja la puntuación de las recetas parecidas y compara categorías e ingredientes por separado aunque tengan el mismo id', () => {
    {
      const puntuaciones = puntuacionesContenido({
        usuarioId: USUARIO, recetas: CATALOGO, resenas: [resena(1, 5), resena(3, 1)],
      });
      for (const { puntuacion } of puntuaciones.values()) {
        expect(puntuacion).toBeGreaterThanOrEqual(0);
        expect(puntuacion).toBeLessThanOrEqual(1);
      }
    }

    vi.clearAllMocks();

    const solo_positiva = puntuacionesContenido({
      usuarioId: USUARIO, recetas: CATALOGO, resenas: [resena(1, 5)],
    });
    const con_negativa = puntuacionesContenido({
      usuarioId: USUARIO, recetas: CATALOGO, resenas: [resena(1, 5), resena(3, 1)],
    });
    // Pasta con setas comparte las setas con el risotto que no gustó.
    expect(con_negativa.get(2).puntuacion).toBeLessThan(solo_positiva.get(2).puntuacion);

    vi.clearAllMocks();

    {
      const catalogo = [
        receta(1, { titulo: 'A', categorias: [5], ingredientes: [1] }),
        receta(2, { titulo: 'B', categorias: [], ingredientes: [5] }),
        receta(3, { titulo: 'C', categorias: [9], ingredientes: [16] }),
      ];
      const puntuaciones = puntuacionesContenido({
        usuarioId: USUARIO, recetas: catalogo, resenas: [resena(1, 5)],
      });
      expect(puntuaciones.get(2).puntuacion).toBe(0);
    }
  });

  it('ignora sin fallar una reseña de una receta que no está en el catálogo y el motivo nombra la receta valorada positivamente que más se parece', () => {
    {
      const puntuaciones = puntuacionesContenido({
        usuarioId: USUARIO, recetas: CATALOGO, resenas: [resena(1, 5), resena(99, 1)],
      });
      expect(puntuaciones.get(2).puntuacion).toBeCloseTo(0.471, 3);
    }

    vi.clearAllMocks();

    {
      const puntuaciones = puntuacionesContenido({
        usuarioId: USUARIO, recetas: CATALOGO, resenas: [resena(1, 5), resena(4, 4)],
      });
      expect(puntuaciones.get(2).motivo).toBe('Se parece a «Pasta al pesto», que valoraste con 5');
    }
  });

  it('devuelve null si el perfil tiene norma 0', () => {
    for (const [_, recetas, resenas] of [
      ['catálogo de una sola receta', [R1], [resena(1, 5)]],
      ['lo que le gustó solo tiene términos de idf 0', [
        receta(1, { titulo: 'A', categorias: [4], ingredientes: [5] }),
        receta(2, { titulo: 'B', categorias: [4], ingredientes: [5, 8] }),
      ], [resena(1, 5)]],
      ['una reseña negativa anula a una positiva idéntica', [
        R1, receta(5, { titulo: 'Pesto bis', categorias: [4], ingredientes: [7, 8, 5] }), R4,
      ], [resena(1, 5), resena(5, 1)]],
    ]) {
      vi.clearAllMocks();

      expect(puntuacionesContenido({ usuarioId: USUARIO, recetas, resenas })).toBeNull();
    }
  });
});

const CATALOGO_COLAB = [1, 2, 3, 4, 5, 6].map(id => receta(id));
const MOTIVO_COLAB = 'A usuarios con gustos parecidos a los tuyos les gustó esta receta';

function resenasDe(usuario_id, notas) {
  return Object.entries(notas).map(([receta_id, puntuacion]) =>
    resena(Number(receta_id), puntuacion, usuario_id)
  );
}

const DE_U = resenasDe(USUARIO, { 1: 5, 2: 4, 3: 1 });
const DE_V = resenasDe(2, { 1: 5, 2: 5, 3: 2, 4: 5 });
const DE_W = resenasDe(3, { 1: 1, 2: 2, 3: 5, 4: 1, 5: 5 });
const DE_X = resenasDe(4, { 1: 4, 5: 5 });
const DE_Y = resenasDe(5, { 1: 4, 2: 4, 3: 2, 4: 3 });

function colaborativo(resenas) {
  return puntuacionesColaborativo({ usuarioId: USUARIO, recetas: CATALOGO_COLAB, resenas });
}

describe('colaborativo: similitud entre usuarios', () => {
  const u = new Map([[1, 2], [2, 1], [3, -2]]);

  it('ejemplo del plan: U y V ≈ 0,889, un usuario con gustos opuestos tiene similitud −1, con menos de 2 recetas en común devuelve 0 y si todo lo que tienen en común es de 3 estrellas devuelve 0, no NaN', () => {
    expect(similitudUsuarios(u, new Map([[1, 2], [2, 2], [3, -1], [4, 2]]))).toBeCloseTo(8 / 9);

    vi.clearAllMocks();

    expect(similitudUsuarios(u, new Map([[1, -2], [2, -1], [3, 2]]))).toBeCloseTo(-1);

    vi.clearAllMocks();

    expect(similitudUsuarios(u, new Map([[1, 1], [5, 2]]))).toBe(0);

    vi.clearAllMocks();

    expect(similitudUsuarios(new Map([[1, 0], [2, 0]]), new Map([[1, 0], [2, 0]]))).toBe(0);
  });
});

describe('colaborativo: puntuacionesColaborativo', () => {
  it('devuelve null', () => {
    for (const [_, resenas] of [
      ['sin datos', []],
      ['un solo usuario', DE_U],
      ['el usuario no tiene reseñas', [...DE_V, ...DE_Y]],
      ['solo hay un vecino opuesto', [...DE_U, ...DE_W]],
      ['solo hay un usuario con pocas recetas en común', [...DE_U, ...DE_X]],
      ['ninguna predicción es mayor que 0', [...DE_U, ...resenasDe(2, { 1: 5, 2: 5, 3: 2, 4: 1 })]],
    ]) {
      vi.clearAllMocks();

      expect(colaborativo(resenas)).toBeNull();
    }
  });

  it('con un vecino perfecto que dio 5 estrellass a R4, R4 puntúa 1 con su motivo, las recetas sin vecinos que opinen quedan a 0, las recetas que el usuario ya reseñó quedan a 0 aunque a los vecinos les gustaran y solo usa los 5 vecinos más parecidos', () => {
    {
      const puntuaciones = colaborativo([...DE_U, ...resenasDe(2, { 1: 5, 2: 4, 3: 1, 4: 5 })]);
      expect(puntuaciones.get(4).puntuacion).toBeCloseTo(1);
      expect(puntuaciones.get(4).motivo).toBe(MOTIVO_COLAB);
    }

    vi.clearAllMocks();

    {
      const puntuaciones = colaborativo([...DE_U, ...DE_V, ...DE_W, ...DE_X, ...DE_Y]);
      expect(puntuaciones.get(4).puntuacion).toBeCloseTo(0.48, 2);
      expect(puntuaciones.get(5)).toEqual({ puntuacion: 0, motivo: null }); 
      expect(puntuaciones.get(6)).toEqual({ puntuacion: 0, motivo: null }); 
      for (const { puntuacion } of puntuaciones.values()) {
        expect(puntuacion).toBeGreaterThanOrEqual(0);
        expect(puntuacion).toBeLessThanOrEqual(1);
      }
    }

    vi.clearAllMocks();

    {
      const puntuaciones = colaborativo([...DE_U, ...DE_V]);
      for (const id of [1, 2, 3]) {
        expect(puntuaciones.get(id)).toEqual({ puntuacion: 0, motivo: null });
      }
    }

    vi.clearAllMocks();

    const perfectos = [10, 11, 12, 13, 14].flatMap(id =>
      resenasDe(id, { 1: 5, 2: 4, 3: 1, 4: 5 })
    );
    const sexto = resenasDe(15, { 1: 4, 2: 4, 3: 2, 4: 1 });
    expect(colaborativo([...DE_U, ...perfectos, ...sexto]).get(4).puntuacion).toBeCloseTo(1);
  });

  it('si dos vecinos empatan y solo cabe uno, gana el de usuario_id menor y ignora sin fallar las reseñas de recetas que no están en el catálogo', () => {
    {
      const perfectos = [10, 11, 12, 13].flatMap(id =>
        resenasDe(id, { 1: 5, 2: 4, 3: 1, 4: 5 })
      );
      const vecino_30 = resenasDe(30, { 1: 4, 2: 4, 3: 2, 4: 5 });
      const vecino_20 = resenasDe(20, { 1: 4, 2: 4, 3: 2, 4: 1 });
      const puntuaciones = colaborativo([...DE_U, ...perfectos, ...vecino_30, ...vecino_20]);
      expect(puntuaciones.get(4).puntuacion).toBeCloseTo(0.612, 3);
    }

    vi.clearAllMocks();

    {
      const puntuaciones = colaborativo([
        ...DE_U, ...DE_V, resena(99, 5), resena(99, 5, 2),
      ]);
      expect(puntuaciones.has(99)).toBe(false);
      expect(puntuaciones.get(4).puntuacion).toBeCloseTo(1);
    }
  });
});

const CATALOGO_COMBINADO = [
  R1,
  { ...R2, valoracion_media: 3, num_resenas: 3 },
  { ...R3, valoracion_media: 5, num_resenas: 3 },
  { ...R4, valoracion_media: 4, num_resenas: 3 },
];
const MOTIVO_CONTENIDO = 'Se parece a «Pasta al pesto», que valoraste con 5';

function combinado(datos) {
  return recomendar({ usuarioId: USUARIO, recetas: CATALOGO_COMBINADO, resenas: [resena(1, 5)], ...datos });
}

// Escenario colaborativo: catálogo sin reseñas (popularidad 0) y sin términos (contenido null).
function colaborativoCombinado() {
  return recomendar({
    usuarioId: USUARIO,
    recetas: CATALOGO_COLAB,
    resenas: [...DE_U, ...DE_V, ...DE_W, ...DE_X, ...DE_Y],
  });
}

describe('recomendar combinado', () => {
  it('combina contenido y popularidad: una receta parecida a lo que le gustó supera a otra más popular y el colaborativo solo suma: la receta que ningún vecino vio no queda por debajo de otra igual, y cada una lleva su motivo', () => {
    {
      const resultado = combinado();
      const [primera, segunda] = resultado;
      expect(ids(resultado)).toEqual([2, 3, 4]);
      expect(resultado[0].puntuacion).toBeCloseTo(0.56, 2);
      expect(resultado[0].afinidad).toBe(56);
      expect(resultado[1].puntuacion).toBeCloseTo(0.34, 2);
      expect(resultado[2].puntuacion).toBeCloseTo(0.3, 2);
      expect(primera).toMatchObject({ recetaId: 2, motivo: MOTIVO_CONTENIDO });
      expect(segunda).toMatchObject({ recetaId: 3, motivo: 'Popular en Cooked: 5 de media en 3 reseñas' });
    }

    vi.clearAllMocks();

    {
      const resultado = colaborativoCombinado();
      expect(ids(resultado)).toEqual([4, 5, 6]);
      expect(resultado[0].puntuacion).toBeCloseTo(0.19, 2);
      expect(resultado[1].puntuacion).toBe(0);
      expect(resultado[2].puntuacion).toBe(0);
      expect(resultado[0].motivo).toBe(MOTIVO_COLAB);
      expect(resultado[1].motivo).toBe('Receta nueva, todavía sin reseñas');
    }
  });

  it('el motivo personal gana aunque la popularidad aporte más', () => {
    const recetas = [R1, { ...R2, valoracion_media: 5, num_resenas: 3 }, CATALOGO_COMBINADO[3]];
    const [primera] = combinado({ recetas });
    expect(primera).toMatchObject({ recetaId: 2, motivo: MOTIVO_CONTENIDO });
  });
});

describe('elegirMotivo', () => {
  const POP = { puntuacion: 1, motivo: 'popularidad' };
  const cont = puntuacion => ({ puntuacion, motivo: 'Se parece a «Pasta al pesto», que valoraste con 5' });
  const colab = puntuacion => ({ puntuacion, motivo: MOTIVO_COLAB });

  it('', () => {
    for (const [_, contenido, colaborativo, empieza] of [
      ['contenido llega al umbral aunque popularidad aporte más', cont(0.3), null, 'Se parece'],
      ['contenido justo en el umbral (0,1) cuenta', cont(0.1), null, 'Se parece'],
      ['colaborativo aporta más que contenido (0,2·0,5 > 0,5·0,12)', cont(0.12), colab(0.5), 'A usuarios'],
      ['contenido aporta más que colaborativo', cont(0.5), colab(0.5), 'Se parece'],
      ['empate entre personales (0,5·0,2 = 0,2·0,5): contenido', cont(0.2), colab(0.5), 'Se parece'],
      ['solo colaborativo llega al umbral', cont(0.05), colab(0.3), 'A usuarios'],
      ['ninguno personal (null): popularidad', null, null, 'popularidad'],
    ]) {
      vi.clearAllMocks();

      expect(elegirMotivo({ contenido, popularidad: POP, colaborativo })).toMatch(new RegExp(`^${empieza}`));
    }
  });

  it('contenido 0,05 no llega al umbral: no da motivo "Se parece a…", sino el de popularidad', () => {
    const motivo = elegirMotivo({ contenido: cont(0.05), popularidad: POP, colaborativo: colab(0.05) });
    expect(motivo).not.toMatch(/^Se parece a/);
    expect(motivo).toBe('popularidad');
  });
});

describe('recomendar combinado: filtros y rangos', () => {

  it('los filtros se aplican antes: no sale aunque se parezca a lo que le gustó si', () => {
    for (const [_, datos, esperado] of [
      ['tiene un ingrediente excluido', { preferencias: { categorias_favoritas: [], ingredientes_excluidos: [2] } }, [4]],
      ['es propia', { recetas: [R1, { ...CATALOGO_COMBINADO[1], autor_id: USUARIO }, CATALOGO_COMBINADO[3]] }, [4]],
    ]) {
      vi.clearAllMocks();

      expect(ids(combinado(datos))).toEqual(esperado);
    }
  });

  it('nunca recomienda una receta ya reseñada, la puntuación no pasa de 1 aunque una favorita tenga 5 (5,5 / 5), la afinidad es un entero entre 0 y 100 y las reseñas de otros usuarios no crean un perfil de contenido', () => {
    expect(ids(combinado())).not.toContain(1);

    vi.clearAllMocks();

    {
      const [resultado] = recomendar({
        usuarioId: USUARIO,
        recetas: [receta(1, { valoracion_media: 5, num_resenas: 3, categorias: [7] })],
        resenas: [],
        preferencias: { categorias_favoritas: [7], ingredientes_excluidos: [] },
      });
      expect(resultado).toMatchObject({ puntuacion: 1, afinidad: 100 });
    }

    vi.clearAllMocks();

    for (const { puntuacion, afinidad } of [...combinado(), ...colaborativoCombinado()]) {
      expect(Number.isInteger(afinidad)).toBe(true);
      expect(afinidad).toBe(Math.round(puntuacion * 100));
      expect(afinidad).toBeGreaterThanOrEqual(0);
      expect(afinidad).toBeLessThanOrEqual(100);
    }

    vi.clearAllMocks();

    {
      const resultado = combinado({ resenas: [resena(1, 5, 7)] });
      // Sin contenido ni colaborativo: solo popularidad
      expect(resultado.map(r => r.motivo)).not.toContain(MOTIVO_CONTENIDO);
      expect(resultado.find(r => r.recetaId === 2).puntuacion).toBeCloseTo(0.7, 2);
    }
  });

  it('desglosarRecomendaciones da la puntuación de cada método y su aporte (peso * puntuación)', () => {
    const [fila] = desglosarRecomendaciones({
      usuarioId: USUARIO, recetas: CATALOGO_COMBINADO, resenas: [resena(1, 5)],
    });
    expect(fila.receta.id).toBe(2);
    expect(fila.metodos.colaborativo).toBeNull();
    expect(fila.aportes.contenido).toBeCloseTo(0.5 * fila.metodos.contenido.puntuacion);
    expect(fila.aportes.popularidad).toBeCloseTo(0.3 * 0.7);
    expect(fila.puntuacion).toBeCloseTo((fila.aportes.contenido + fila.aportes.popularidad) / 0.8);
  });
});

describe('afinidadReceta', () => {
  const datos = (extra = {}) => ({
    usuarioId: USUARIO,
    recetas: CATALOGO_COMBINADO,
    resenas: [resena(1, 5)],
    ...extra,
  });

  it('devuelve null si la receta no está en el catálogo, una receta propia no se puntúa, una receta ya reseñada devuelve la nota que le puso el usuario y una receta con un ingrediente excluido no se puntúa', () => {
    expect(afinidadReceta({ ...datos(), recetaId: 999 })).toBeNull();

    vi.clearAllMocks();

    const recetas = [...CATALOGO_COMBINADO, receta(5, { autor_id: USUARIO })];
    expect(afinidadReceta({ ...datos({ recetas }), recetaId: 5 })).toEqual({ estado: 'propia' });

    vi.clearAllMocks();

    expect(afinidadReceta({ ...datos(), recetaId: 1 })).toEqual({ estado: 'resenada', puntuacion: 5 });

    vi.clearAllMocks();

    const preferencias = { ingredientes_excluidos: [R2.ingredientes[0]] };
    expect(afinidadReceta({ ...datos({ preferencias }), recetaId: 2 })).toEqual({ estado: 'excluida' });
  });

  it('la receta tiene la misma afinidad y motivo que en recomendar, y el desglose de desglosarRecomendaciones de 0 a 100', () => {
    for (const recetaId of [2, 3, 4]) {
      vi.clearAllMocks();

      const enRecomendar = combinado().find(r => r.recetaId === recetaId);

      expect(afinidadReceta({ ...datos(), recetaId })).toMatchObject({
        estado: 'calculada',
        afinidad: enRecomendar.afinidad,
        motivo: enRecomendar.motivo,
        personalizada: true,
      });

      const { metodos } = desglosarRecomendaciones(datos()).find(e => e.receta.id === recetaId);

      expect(afinidadReceta({ ...datos(), recetaId }).desglose).toEqual({
        contenido: { puntuacion: Math.round(metodos.contenido.puntuacion * 100), peso: PESOS.contenido },
        popularidad: { puntuacion: Math.round(metodos.popularidad.puntuacion * 100), peso: PESOS.popularidad },
        colaborativo: null,
      });
    }
  });

  it('el desglose explica la cifra: media de los métodos con datos, ponderada por su peso y sin reseñas, sin vecinos y sin categorías favoritas no es personalizada y contenido y colaborativo son null en el desglose', () => {
    {
      const { afinidad, desglose } = afinidadReceta({ ...datos(), recetaId: 2 });
      const metodos = Object.values(desglose).filter(m => m !== null);
      const media = metodos.reduce((suma, m) => suma + m.peso * m.puntuacion, 0)
        / metodos.reduce((suma, m) => suma + m.peso, 0);

      expect(Math.abs(media - afinidad)).toBeLessThanOrEqual(1);
    }

    vi.clearAllMocks();

    {
      const afinidad = afinidadReceta({ ...datos({ resenas: [] }), recetaId: 3 });
      const { desglose } = afinidad;

      expect(desglose.contenido).toBeNull();
      expect(desglose.colaborativo).toBeNull();
      expect(desglose.popularidad.peso).toBe(PESOS.popularidad);
      expect(afinidad).toMatchObject({ estado: 'calculada', personalizada: false });
    }
  });

  it('con solo el colaborativo, el desglose tiene colaborativo y no contenido, es personalizada y coincide con recomendar y con categorías favoritas es personalizada aunque no tenga reseñas', () => {
    {
      const resenas = [...DE_U, ...DE_V, ...DE_W, ...DE_X, ...DE_Y];
      const enRecomendar = colaborativoCombinado().find(r => r.recetaId === 4);
      const afinidad = afinidadReceta({ usuarioId: USUARIO, recetas: CATALOGO_COLAB, resenas, recetaId: 4 });
      const { desglose } = afinidad;

      expect(desglose.contenido).toBeNull();
      expect(desglose.colaborativo).toEqual({ puntuacion: expect.any(Number), peso: PESOS.colaborativo });
      expect(desglose.colaborativo.puntuacion).toBeGreaterThan(0);
      expect(afinidad).toMatchObject({ estado: 'calculada', afinidad: enRecomendar.afinidad, personalizada: true });
    }

    vi.clearAllMocks();

    const preferencias = { categorias_favoritas: [99] };
    expect(afinidadReceta({ ...datos({ resenas: [], preferencias }), recetaId: 3 }))
      .toMatchObject({ estado: 'calculada', personalizada: true });
  });
});
