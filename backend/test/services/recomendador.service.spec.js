import { describe, expect, it } from 'vitest';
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

// Receta de prueba: solo se indican los campos que cambian en cada test.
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

describe('puntuacionPopularidad', () => {
  it('usa un mínimo de 3 votos', () => {
    expect(MINIMO_VOTOS).toBe(3);
  });

  it.each([
    [0, 0, 3, 4, 4],
    [3, 5, 3, 4, 4.5],
    [1, 5, 3, 4, 4.25],
    [97, 5, 3, 4, 4.97],
  ])('v=%i, R=%f, m=%i, C=%f → %f', (v, R, m, C, esperado) => {
    expect(puntuacionPopularidad(v, R, m, C)).toBeCloseTo(esperado);
  });
});

describe('recomendar sin historial: filtros', () => {
  it('excluye las recetas que el usuario ya ha reseñado', () => {
    const resultado = recomendar({
      usuarioId: USUARIO,
      recetas: [receta(1), receta(2), receta(3)],
      resenas: [
        { usuario_id: USUARIO, receta_id: 2, puntuacion: 5 },
        { usuario_id: 7, receta_id: 3, puntuacion: 4 },
      ],
    });
    expect(ids(resultado)).toEqual([1, 3]);
  });

  it('excluye las recetas propias', () => {
    const resultado = recomendar({
      usuarioId: USUARIO,
      recetas: [receta(1, { autor_id: USUARIO }), receta(2)],
      resenas: [],
    });
    expect(ids(resultado)).toEqual([2]);
  });

  it('excluye las recetas con algún ingrediente excluido (por id)', () => {
    const resultado = recomendar({
      usuarioId: USUARIO,
      recetas: [receta(1, { ingredientes: [5, 12] }), receta(2, { ingredientes: [5] })],
      resenas: [],
      preferencias: { categorias_favoritas: [], ingredientes_excluidos: [12] },
    });
    expect(ids(resultado)).toEqual([2]);
  });

  it('respeta el tiempo máximo y descarta las recetas sin tiempo conocido', () => {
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
  });

  it('respeta las kcal máximas y descarta las recetas sin kcal conocidas', () => {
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
  });

  it('sin filtro de kcal mantiene las recetas sin kcal conocidas', () => {
    const resultado = recomendar({
      usuarioId: USUARIO,
      recetas: [receta(1, { kcal_racion: null })],
      resenas: [],
    });
    expect(ids(resultado)).toEqual([1]);
  });

  // SCRUM-120: filtros nutricionales por ración.
  it.each([
    ['proteínas mínimas', { proteinasMin: 20 }, 'proteinas_racion', 20, 19.9],
    ['hidratos máximos', { hidratosMax: 30 }, 'hidratos_racion', 30, 30.1],
    ['grasas máximas', { grasasMax: 15 }, 'grasas_racion', 15, 15.1],
  ])('respeta las %s (el límite justo pasa) y descarta las recetas sin ese dato', (_filtro, filtros, campo, pasa, noPasa) => {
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
  });

  it('los filtros nutricionales se suman entre sí y con las kcal máximas', () => {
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
  });

  it('sin filtros nutricionales la salida es idéntica a la de antes, aunque falten los datos', () => {
    const recetas = [
      receta(1, { proteinas_racion: null, hidratos_racion: null, grasas_racion: null }),
      receta(2, { proteinas_racion: 5, hidratos_racion: 90, grasas_racion: 40, valoracion_media: 4, num_resenas: 2 }),
    ];
    // Como llegaban antes de SCRUM-120: sin proteínas, hidratos ni grasas.
    const recetasAntes = recetas.map(({ proteinas_racion, hidratos_racion, grasas_racion, ...resto }) => resto);
    const datos = { usuarioId: USUARIO, resenas: [], filtros: { kcalMax: 500 } };

    const resultado = recomendar({ ...datos, recetas });

    expect(resultado).toEqual(recomendar({ ...datos, recetas: recetasAntes }));
    expect(ids(resultado)).toEqual([2, 1]);
  });

  it('respeta el filtro de categoría', () => {
    const resultado = recomendar({
      usuarioId: USUARIO,
      recetas: [receta(1, { categorias: [2, 4] }), receta(2, { categorias: [3] })],
      resenas: [],
      filtros: { categoria: 4 },
    });
    expect(ids(resultado)).toEqual([1]);
  });

  it('devuelve una lista vacía si ninguna receta es compatible', () => {
    const resultado = recomendar({
      usuarioId: USUARIO,
      recetas: [receta(1, { tiempo_preparacion_min: 90 })],
      resenas: [],
      filtros: { tiempoMax: 20 },
    });
    expect(resultado).toEqual([]);
  });

  it('devuelve una lista vacía si no hay recetas', () => {
    expect(recomendar({ usuarioId: USUARIO, recetas: [], resenas: [] })).toEqual([]);
  });
});

describe('recomendar sin historial: orden y resultado', () => {
  it('ordena por popularidad ponderada, no solo por la media', () => {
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
  });

  it('a igual puntuación, desempata por nº de reseñas y después por id', () => {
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
  });

  it('funciona aunque ninguna receta tenga reseñas', () => {
    const resultado = recomendar({
      usuarioId: USUARIO,
      recetas: [receta(2), receta(1)],
      resenas: [],
    });
    expect(resultado).toEqual([
      { recetaId: 1, puntuacion: 0, afinidad: 0, motivo: 'Receta nueva, todavía sin reseñas' },
      { recetaId: 2, puntuacion: 0, afinidad: 0, motivo: 'Receta nueva, todavía sin reseñas' },
    ]);
  });

  it('devuelve como máximo 6 recetas por defecto', () => {
    const recetas = [1, 2, 3, 4, 5, 6, 7, 8].map(id => receta(id));
    expect(recomendar({ usuarioId: USUARIO, recetas, resenas: [] })).toHaveLength(6);
  });

  it('respeta un límite distinto', () => {
    const recetas = [1, 2, 3].map(id => receta(id));
    const resultado = recomendar({ usuarioId: USUARIO, recetas, resenas: [], limite: 2 });
    expect(ids(resultado)).toEqual([1, 2]);
  });

  it('redondea la puntuación a 2 decimales', () => {
    // receta 1: 0.25·5 + 0.75·4.333… = 4.5 → / 5 = 0.9
    // receta 2: 0.4·4 + 0.6·4.333… = 4.2 → / 5 = 0.84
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

  it.each([
    [4.5, 12, 'Popular en Cooked: 4,5 de media en 12 reseñas'],
    [4.333, 3, 'Popular en Cooked: 4,3 de media en 3 reseñas'],
    [5, 1, 'Popular en Cooked: 5 de media en 1 reseña'],
    [0, 0, 'Receta nueva, todavía sin reseñas'],
  ])('motivo para media %f con %i reseñas', (media, num, motivo) => {
    const [resultado] = recomendar({
      usuarioId: USUARIO,
      recetas: [receta(1, { valoracion_media: media, num_resenas: num })],
      resenas: [],
    });
    expect(resultado.motivo).toBe(motivo);
  });
});

describe('recomendar sin historial: categorías favoritas', () => {
  // Las dos recetas tienen la misma popularidad: solo cambia la categoría.
  const recetas = [
    receta(1, { valoracion_media: 4, num_resenas: 5, categorias: [3] }),
    receta(2, { valoracion_media: 4, num_resenas: 5, categorias: [2, 7] }),
  ];

  it('usa un bonus de 0.5', () => {
    expect(BONUS_CATEGORIA_FAVORITA).toBe(0.5);
  });

  it('suma el bonus si la receta tiene alguna categoría favorita', () => {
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
  });

  it('no suma bonus si no hay categorías favoritas', () => {
    const resultado = recomendar({
      usuarioId: USUARIO,
      recetas,
      resenas: [],
      preferencias: { categorias_favoritas: [], ingredientes_excluidos: [] },
    });
    expect(resultado.map(r => r.puntuacion)).toEqual([0.8, 0.8]);
    expect(resultado[1].motivo).toBe('Popular en Cooked: 4 de media en 5 reseñas');
  });

  it('las favoritas no excluyen las recetas de otras categorías', () => {
    const resultado = recomendar({
      usuarioId: USUARIO,
      recetas: [receta(1, { categorias: [3] }), receta(2, { categorias: [] })],
      resenas: [],
      preferencias: { categorias_favoritas: [7], ingredientes_excluidos: [] },
    });
    expect(ids(resultado)).toEqual([1, 2]);
  });
});

// SCRUM 51: recomendación por contenido

const R1 = receta(1, { titulo: 'Pasta al pesto', categorias: [4], ingredientes: [7, 8, 5] });
const R2 = receta(2, { titulo: 'Pasta con setas', categorias: [4], ingredientes: [7, 2, 5] });
const R3 = receta(3, { titulo: 'Risotto de setas', categorias: [5], ingredientes: [1, 2, 5] });
const R4 = receta(4, { titulo: 'Ensalada de espinacas', categorias: [9], ingredientes: [16, 15, 5] });
const CATALOGO = [R1, R2, R3, R4];

function resena(receta_id, puntuacion, usuario_id = USUARIO) {
  return { usuario_id, receta_id, puntuacion };
}

describe('contenido: términos e idf', () => {
  it('convierte la receta en términos con prefijo c: (categoría) e i: (ingrediente)', () => {
    expect(terminosReceta(R1)).toEqual(['c:4', 'i:7', 'i:8', 'i:5']);
  });

  it.each([
    ['i:5', 0],             
    ['c:4', Math.log(2)],   
    ['i:2', Math.log(2)],   
    ['i:8', Math.log(4)],   
    ['c:5', Math.log(4)],   
  ])('idf de %s = %f', (termino, esperado) => {
    expect(calcularIdf(CATALOGO).get(termino)).toBeCloseTo(esperado);
  });

  it('el vector de una receta tiene como peso el idf de cada término (tf = 1)', () => {
    const vector = vectorTfIdf(R1, calcularIdf(CATALOGO));
    expect(vector.get('c:4')).toBeCloseTo(Math.log(2));
    expect(vector.get('i:8')).toBeCloseTo(Math.log(4));
    expect(vector.get('i:5')).toBe(0);
  });
});

describe('contenido: similitud del coseno', () => {
  const a = new Map([['c:4', 1], ['i:7', 2]]);

  it('dos vectores iguales tienen similitud 1', () => {
    expect(similitudCoseno(a, a)).toBeCloseTo(1);
  });

  it('sin términos en común la similitud es 0', () => {
    expect(similitudCoseno(a, new Map([['i:8', 3]]))).toBe(0);
  });

  it('con un vector vacío o de ceros devuelve 0, no NaN', () => {
    expect(similitudCoseno(a, new Map())).toBe(0);
    expect(similitudCoseno(a, new Map([['c:4', 0]]))).toBe(0);
  });

  it('ejemplo del plan: Pasta al pesto vs Pasta con setas ≈ 0,47', () => {
    const idf = calcularIdf(CATALOGO);
    expect(similitudCoseno(vectorTfIdf(R1, idf), vectorTfIdf(R2, idf))).toBeCloseTo(0.471, 3);
  });
});

describe('contenido: perfil del usuario', () => {
  const idf = calcularIdf(CATALOGO);
  const vectores = new Map(CATALOGO.map(r => [r.id, vectorTfIdf(r, idf)]));

  it.each([
    [5, 2],
    [4, 1],
    [3, 0],
    [2, -1],
    [1, -2],
  ])('una reseña de %i pesa %i', (puntuacion, peso) => {
    const perfil = perfilUsuario(USUARIO, [resena(1, puntuacion)], vectores);
    expect(perfil.get('i:8') ?? 0).toBeCloseTo(peso * Math.log(4));
  });

  it('ignora las reseñas de otros usuarios', () => {
    expect(perfilUsuario(USUARIO, [resena(1, 5, 7)], vectores).size).toBe(0);
  });

  it('ignora sin fallar una reseña de una receta que no está en el catálogo', () => {
    expect(perfilUsuario(USUARIO, [resena(99, 5)], vectores).size).toBe(0);
  });
});

describe('contenido: puntuacionesContenido', () => {
  it('con 5 a Pasta al pesto, Pasta con setas queda por delante del risotto y la ensalada', () => {
    const puntuaciones = puntuacionesContenido({
      usuarioId: USUARIO, recetas: CATALOGO, resenas: [resena(1, 5)],
    });
    expect(puntuaciones.get(2).puntuacion).toBeCloseTo(0.471, 3);
    expect(puntuaciones.get(3).puntuacion).toBe(0);
    expect(puntuaciones.get(4).puntuacion).toBe(0);
  });

  it.each([
    ['sin reseñas', []],
    ['solo reseñas neutrales', [resena(1, 3)]],
    ['solo reseñas negativas', [resena(1, 1), resena(3, 2)]],
    ['solo reseñas de otros usuarios', [resena(1, 5, 7)]],
  ])('devuelve null (arranque en frío) %s', (_, resenas) => {
    expect(puntuacionesContenido({ usuarioId: USUARIO, recetas: CATALOGO, resenas })).toBeNull();
  });

  it('todas las puntuaciones están entre 0 y 1, aunque haya reseñas negativas', () => {
    const puntuaciones = puntuacionesContenido({
      usuarioId: USUARIO, recetas: CATALOGO, resenas: [resena(1, 5), resena(3, 1)],
    });
    for (const { puntuacion } of puntuaciones.values()) {
      expect(puntuacion).toBeGreaterThanOrEqual(0);
      expect(puntuacion).toBeLessThanOrEqual(1);
    }
  });

  it('una reseña negativa baja la puntuación de las recetas parecidas', () => {
    const solo_positiva = puntuacionesContenido({
      usuarioId: USUARIO, recetas: CATALOGO, resenas: [resena(1, 5)],
    });
    const con_negativa = puntuacionesContenido({
      usuarioId: USUARIO, recetas: CATALOGO, resenas: [resena(1, 5), resena(3, 1)],
    });
    // Pasta con setas comparte las setas con el risotto que no gustó.
    expect(con_negativa.get(2).puntuacion).toBeLessThan(solo_positiva.get(2).puntuacion);
  });

  it('compara categorías e ingredientes por separado aunque tengan el mismo id', () => {
    const catalogo = [
      receta(1, { titulo: 'A', categorias: [5], ingredientes: [1] }),
      receta(2, { titulo: 'B', categorias: [], ingredientes: [5] }),
      receta(3, { titulo: 'C', categorias: [9], ingredientes: [16] }),
    ];
    const puntuaciones = puntuacionesContenido({
      usuarioId: USUARIO, recetas: catalogo, resenas: [resena(1, 5)],
    });
    expect(puntuaciones.get(2).puntuacion).toBe(0);
  });

  it('ignora sin fallar una reseña de una receta que no está en el catálogo', () => {
    const puntuaciones = puntuacionesContenido({
      usuarioId: USUARIO, recetas: CATALOGO, resenas: [resena(1, 5), resena(99, 1)],
    });
    expect(puntuaciones.get(2).puntuacion).toBeCloseTo(0.471, 3);
  });

  it('el motivo nombra la receta valorada positivamente que más se parece', () => {
    const puntuaciones = puntuacionesContenido({
      usuarioId: USUARIO, recetas: CATALOGO, resenas: [resena(1, 5), resena(4, 4)],
    });
    expect(puntuaciones.get(2).motivo).toBe('Se parece a «Pasta al pesto», que valoraste con 5');
  });

  it.each([
    ['catálogo de una sola receta', [R1], [resena(1, 5)]],
    ['lo que le gustó solo tiene términos de idf 0', [
      receta(1, { titulo: 'A', categorias: [4], ingredientes: [5] }),
      receta(2, { titulo: 'B', categorias: [4], ingredientes: [5, 8] }),
    ], [resena(1, 5)]],
    ['una reseña negativa anula a una positiva idéntica', [
      R1, receta(5, { titulo: 'Pesto bis', categorias: [4], ingredientes: [7, 8, 5] }), R4,
    ], [resena(1, 5), resena(5, 1)]],
  ])('devuelve null si el perfil tiene norma 0: %s', (_, recetas, resenas) => {
    expect(puntuacionesContenido({ usuarioId: USUARIO, recetas, resenas })).toBeNull();
  });

  it('el motivo es null cuando la puntuación es 0', () => {
    const puntuaciones = puntuacionesContenido({
      usuarioId: USUARIO, recetas: CATALOGO, resenas: [resena(1, 5)],
    });
    expect(puntuaciones.get(3)).toEqual({ puntuacion: 0, motivo: null });
    expect(puntuaciones.get(4)).toEqual({ puntuacion: 0, motivo: null });
    expect(puntuaciones.get(2).motivo).toBe('Se parece a «Pasta al pesto», que valoraste con 5');
  });
});

// = SCRUM 99, filtrado colaborativo =
const CATALOGO_COLAB = [1, 2, 3, 4, 5, 6].map(id => receta(id));
const MOTIVO_COLAB = 'A usuarios con gustos parecidos a los tuyos les gustó esta receta';

// Reseñas de un usuario a partir de { recetaId: puntuacion }.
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

  it('usa un mínimo de 2 recetas en común y 5 vecinos', () => {
    expect(MINIMO_EN_COMUN).toBe(2);
    expect(K_VECINOS).toBe(5);
  });

  it('ejemplo del plan: U y V ≈ 0,889', () => {
    expect(similitudUsuarios(u, new Map([[1, 2], [2, 2], [3, -1], [4, 2]]))).toBeCloseTo(8 / 9);
  });

  it('un usuario con gustos opuestos tiene similitud −1', () => {
    expect(similitudUsuarios(u, new Map([[1, -2], [2, -1], [3, 2]]))).toBeCloseTo(-1);
  });

  it('con menos de 2 recetas en común devuelve 0', () => {
    expect(similitudUsuarios(u, new Map([[1, 1], [5, 2]]))).toBe(0);
  });

  it('si todo lo que tienen en común es de 3 estrellas devuelve 0, no NaN', () => {
    expect(similitudUsuarios(new Map([[1, 0], [2, 0]]), new Map([[1, 0], [2, 0]]))).toBe(0);
  });
});

describe('colaborativo: puntuacionesColaborativo', () => {
  it.each([
    ['sin datos', []],
    ['un solo usuario', DE_U],
    ['el usuario no tiene reseñas', [...DE_V, ...DE_Y]],
    ['solo hay un vecino opuesto', [...DE_U, ...DE_W]],
    ['solo hay un usuario con pocas recetas en común', [...DE_U, ...DE_X]],
    ['ninguna predicción es mayor que 0', [...DE_U, ...resenasDe(2, { 1: 5, 2: 5, 3: 2, 4: 1 })]],
  ])('devuelve null: %s', (_, resenas) => {
    expect(colaborativo(resenas)).toBeNull();
  });

  it('con un vecino perfecto que dio 5 estrellass a R4, R4 puntúa 1 con su motivo', () => {
    const puntuaciones = colaborativo([...DE_U, ...resenasDe(2, { 1: 5, 2: 4, 3: 1, 4: 5 })]);
    expect(puntuaciones.get(4).puntuacion).toBeCloseTo(1);
    expect(puntuaciones.get(4).motivo).toBe(MOTIVO_COLAB);
  });

  it('las recetas sin vecinos que opinen quedan a 0', () => {
    const puntuaciones = colaborativo([...DE_U, ...DE_V, ...DE_W, ...DE_X, ...DE_Y]);
    expect(puntuaciones.get(4).puntuacion).toBeCloseTo(0.48, 2);
    expect(puntuaciones.get(5)).toEqual({ puntuacion: 0, motivo: null }); 
    expect(puntuaciones.get(6)).toEqual({ puntuacion: 0, motivo: null }); 
    for (const { puntuacion } of puntuaciones.values()) {
      expect(puntuacion).toBeGreaterThanOrEqual(0);
      expect(puntuacion).toBeLessThanOrEqual(1);
    }
  });

  it('las recetas que el usuario ya reseñó quedan a 0 aunque a los vecinos les gustaran', () => {
    const puntuaciones = colaborativo([...DE_U, ...DE_V]);
    for (const id of [1, 2, 3]) {
      expect(puntuaciones.get(id)).toEqual({ puntuacion: 0, motivo: null });
    }
  });

  it('solo usa los 5 vecinos más parecidos', () => {
    const perfectos = [10, 11, 12, 13, 14].flatMap(id =>
      resenasDe(id, { 1: 5, 2: 4, 3: 1, 4: 5 })
    );
    const sexto = resenasDe(15, { 1: 4, 2: 4, 3: 2, 4: 1 });
    expect(colaborativo([...DE_U, ...perfectos, ...sexto]).get(4).puntuacion).toBeCloseTo(1);
  });

  it('si dos vecinos empatan y solo cabe uno, gana el de usuario_id menor', () => {
    const perfectos = [10, 11, 12, 13].flatMap(id =>
      resenasDe(id, { 1: 5, 2: 4, 3: 1, 4: 5 })
    );
    const vecino_30 = resenasDe(30, { 1: 4, 2: 4, 3: 2, 4: 5 });
    const vecino_20 = resenasDe(20, { 1: 4, 2: 4, 3: 2, 4: 1 });
    const puntuaciones = colaborativo([...DE_U, ...perfectos, ...vecino_30, ...vecino_20]);
    expect(puntuaciones.get(4).puntuacion).toBeCloseTo(0.612, 3);
  });

  it('ignora sin fallar las reseñas de recetas que no están en el catálogo', () => {
    const puntuaciones = colaborativo([
      ...DE_U, ...DE_V, resena(99, 5), resena(99, 5, 2),
    ]);
    expect(puntuaciones.has(99)).toBe(false);
    expect(puntuaciones.get(4).puntuacion).toBeCloseTo(1);
  });
});

// = SCRUM 100, combinación de métodos =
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
  it('usa los pesos contenido 0,5, popularidad 0,3 y colaborativo 0,2', () => {
    expect(PESOS).toEqual({ contenido: 0.5, popularidad: 0.3, colaborativo: 0.2 });
  });

  it('combina contenido y popularidad', () => {
    const resultado = combinado();
    expect(ids(resultado)).toEqual([2, 3, 4]);
    expect(resultado[0].puntuacion).toBeCloseTo(0.56, 2);
    expect(resultado[0].afinidad).toBe(56);
    expect(resultado[1].puntuacion).toBeCloseTo(0.34, 2);
    expect(resultado[2].puntuacion).toBeCloseTo(0.3, 2);
  });

  it('una receta parecida a lo que le gustó supera a otra más popular', () => {
    const [primera, segunda] = combinado();
    expect(primera).toMatchObject({ recetaId: 2, motivo: MOTIVO_CONTENIDO });
    expect(segunda).toMatchObject({ recetaId: 3, motivo: 'Popular en Cooked: 5 de media en 3 reseñas' });
  });

  it('el colaborativo solo suma: la receta que ningún vecino vio no queda por debajo de otra igual', () => {
    const resultado = colaborativoCombinado();
    expect(ids(resultado)).toEqual([4, 5, 6]);
    expect(resultado[0].puntuacion).toBeCloseTo(0.19, 2);
    expect(resultado[1].puntuacion).toBe(0);
    expect(resultado[2].puntuacion).toBe(0);
  });

  it.each([
    ['contenido', () => combinado()[0], MOTIVO_CONTENIDO],
    ['popularidad (contenido 0)', () => combinado()[1], 'Popular en Cooked: 5 de media en 3 reseñas'],
    ['colaborativo', () => colaborativoCombinado()[0], MOTIVO_COLAB],
    ['popularidad (ningún método personal aporta)', () => colaborativoCombinado()[1], 'Receta nueva, todavía sin reseñas'],
  ])('en recomendar, el motivo de la receta es el de %s', (_, elemento, motivo) => {
    expect(elemento().motivo).toBe(motivo);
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

  it('usa un umbral de 0,1 para los motivos personales', () => {
    expect(UMBRAL_MOTIVO_PERSONAL).toBe(0.1);
  });

  it.each([
    ['contenido llega al umbral aunque popularidad aporte más', cont(0.3), null, 'Se parece'],
    ['contenido justo en el umbral (0,1) cuenta', cont(0.1), null, 'Se parece'],
    ['colaborativo aporta más que contenido (0,2·0,5 > 0,5·0,12)', cont(0.12), colab(0.5), 'A usuarios'],
    ['contenido aporta más que colaborativo', cont(0.5), colab(0.5), 'Se parece'],
    ['empate entre personales (0,5·0,2 = 0,2·0,5): contenido', cont(0.2), colab(0.5), 'Se parece'],
    ['solo colaborativo llega al umbral', cont(0.05), colab(0.3), 'A usuarios'],
    ['ninguno personal (null): popularidad', null, null, 'popularidad'],
  ])('%s', (_, contenido, colaborativo, empieza) => {
    expect(elegirMotivo({ contenido, popularidad: POP, colaborativo })).toMatch(new RegExp(`^${empieza}`));
  });

  it('contenido 0,05 no llega al umbral: no da motivo "Se parece a…", sino el de popularidad', () => {
    const motivo = elegirMotivo({ contenido: cont(0.05), popularidad: POP, colaborativo: colab(0.05) });
    expect(motivo).not.toMatch(/^Se parece a/);
    expect(motivo).toBe('popularidad');
  });
});

describe('recomendar combinado: filtros y rangos', () => {

  it.each([
    ['tiene un ingrediente excluido', { preferencias: { categorias_favoritas: [], ingredientes_excluidos: [2] } }, [4]],
    ['es propia', { recetas: [R1, { ...CATALOGO_COMBINADO[1], autor_id: USUARIO }, CATALOGO_COMBINADO[3]] }, [4]],
  ])('los filtros se aplican antes: no sale aunque se parezca a lo que le gustó si %s', (_, datos, esperado) => {
    expect(ids(combinado(datos))).toEqual(esperado);
  });

  it('nunca recomienda una receta ya reseñada', () => {
    expect(ids(combinado())).not.toContain(1);
  });

  it('la puntuación no pasa de 1 aunque una favorita tenga 5 (5,5 / 5)', () => {
    const [resultado] = recomendar({
      usuarioId: USUARIO,
      recetas: [receta(1, { valoracion_media: 5, num_resenas: 3, categorias: [7] })],
      resenas: [],
      preferencias: { categorias_favoritas: [7], ingredientes_excluidos: [] },
    });
    expect(resultado).toMatchObject({ puntuacion: 1, afinidad: 100 });
  });

  it('la afinidad es un entero entre 0 y 100', () => {
    for (const { puntuacion, afinidad } of [...combinado(), ...colaborativoCombinado()]) {
      expect(Number.isInteger(afinidad)).toBe(true);
      expect(afinidad).toBe(Math.round(puntuacion * 100));
      expect(afinidad).toBeGreaterThanOrEqual(0);
      expect(afinidad).toBeLessThanOrEqual(100);
    }
  });

  it('las reseñas de otros usuarios no crean un perfil de contenido', () => {
    const resultado = combinado({ resenas: [resena(1, 5, 7)] });
    // Sin contenido ni colaborativo: solo popularidad
    expect(resultado.map(r => r.motivo)).not.toContain(MOTIVO_CONTENIDO);
    expect(resultado.find(r => r.recetaId === 2).puntuacion).toBeCloseTo(0.7, 2);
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

// = SCRUM-116, afinidad de una receta concreta =
describe('afinidadReceta', () => {
  const datos = (extra = {}) => ({
    usuarioId: USUARIO,
    recetas: CATALOGO_COMBINADO,
    resenas: [resena(1, 5)],
    ...extra,
  });

  it('devuelve null si la receta no está en el catálogo', () => {
    expect(afinidadReceta({ ...datos(), recetaId: 999 })).toBeNull();
  });

  it('una receta propia no se puntúa', () => {
    const recetas = [...CATALOGO_COMBINADO, receta(5, { autor_id: USUARIO })];
    expect(afinidadReceta({ ...datos({ recetas }), recetaId: 5 })).toEqual({ estado: 'propia' });
  });

  it('una receta ya reseñada devuelve la nota que le puso el usuario', () => {
    expect(afinidadReceta({ ...datos(), recetaId: 1 })).toEqual({ estado: 'resenada', puntuacion: 5 });
  });

  it('una receta con un ingrediente excluido no se puntúa', () => {
    const preferencias = { ingredientes_excluidos: [R2.ingredientes[0]] };
    expect(afinidadReceta({ ...datos({ preferencias }), recetaId: 2 })).toEqual({ estado: 'excluida' });
  });

  it.each([2, 3, 4])('la receta %i tiene la misma afinidad y motivo que en recomendar', (recetaId) => {
    const enRecomendar = combinado().find(r => r.recetaId === recetaId);

    expect(afinidadReceta({ ...datos(), recetaId })).toMatchObject({
      estado: 'calculada',
      afinidad: enRecomendar.afinidad,
      motivo: enRecomendar.motivo,
      personalizada: true,
    });
  });

  it.each([2, 3, 4])('el desglose de la receta %i es el de desglosarRecomendaciones, de 0 a 100', (recetaId) => {
    const { metodos } = desglosarRecomendaciones(datos()).find(e => e.receta.id === recetaId);

    expect(afinidadReceta({ ...datos(), recetaId }).desglose).toEqual({
      contenido: { puntuacion: Math.round(metodos.contenido.puntuacion * 100), peso: PESOS.contenido },
      popularidad: { puntuacion: Math.round(metodos.popularidad.puntuacion * 100), peso: PESOS.popularidad },
      colaborativo: null,
    });
  });

  it('el desglose explica la cifra: media de los métodos con datos, ponderada por su peso', () => {
    const { afinidad, desglose } = afinidadReceta({ ...datos(), recetaId: 2 });
    const metodos = Object.values(desglose).filter(m => m !== null);
    const media = metodos.reduce((suma, m) => suma + m.peso * m.puntuacion, 0)
      / metodos.reduce((suma, m) => suma + m.peso, 0);

    expect(Math.abs(media - afinidad)).toBeLessThanOrEqual(1); // solo difiere por el redondeo
  });

  it('sin reseñas positivas ni vecinos, contenido y colaborativo son null en el desglose', () => {
    const { desglose } = afinidadReceta({ ...datos({ resenas: [] }), recetaId: 3 });

    expect(desglose.contenido).toBeNull();
    expect(desglose.colaborativo).toBeNull();
    expect(desglose.popularidad.peso).toBe(PESOS.popularidad);
  });

  it('con solo el colaborativo, el desglose tiene colaborativo y no contenido', () => {
    const resenas = [...DE_U, ...DE_V, ...DE_W, ...DE_X, ...DE_Y];
    const { desglose } = afinidadReceta({ usuarioId: USUARIO, recetas: CATALOGO_COLAB, resenas, recetaId: 4 });

    expect(desglose.contenido).toBeNull();
    expect(desglose.colaborativo).toEqual({ puntuacion: expect.any(Number), peso: PESOS.colaborativo });
    expect(desglose.colaborativo.puntuacion).toBeGreaterThan(0);
  });

  it('con solo el colaborativo también es personalizada y coincide con recomendar', () => {
    const resenas = [...DE_U, ...DE_V, ...DE_W, ...DE_X, ...DE_Y];
    const enRecomendar = colaborativoCombinado().find(r => r.recetaId === 4);

    expect(afinidadReceta({ usuarioId: USUARIO, recetas: CATALOGO_COLAB, resenas, recetaId: 4 }))
      .toMatchObject({ estado: 'calculada', afinidad: enRecomendar.afinidad, personalizada: true });
  });

  it('sin reseñas, sin vecinos y sin categorías favoritas no es personalizada', () => {
    expect(afinidadReceta({ ...datos({ resenas: [] }), recetaId: 3 }))
      .toMatchObject({ estado: 'calculada', personalizada: false });
  });

  it('con categorías favoritas es personalizada aunque no tenga reseñas', () => {
    const preferencias = { categorias_favoritas: [99] };
    expect(afinidadReceta({ ...datos({ resenas: [], preferencias }), recetaId: 3 }))
      .toMatchObject({ estado: 'calculada', personalizada: true });
  });
});
