import { beforeEach, describe, expect, it, vi } from 'vitest';
import { 
    validarFechaInicio,
    obtenerMenuSemana,
    guardarMenuSemana,
    obtenerPropuestas,
    generarListaCompra,
    obtenerListaCompra,
    actualizarItemLista,
    eliminarItemLista,
    completarPlato,
    completarSemana, } from '../../src/services/planificador.services';

const mocks = vi.hoisted(() => ({
    pool: { query: vi.fn(), connect: vi.fn() },
    recetasQueAprovechanDespensa: vi.fn(),
    cargarDespensa: vi.fn(),
    cargarRecetas: vi.fn(),
    obtenerRecomendaciones: vi.fn(),
    sumar: vi.fn(),
    cantidadQueFalta: vi.fn(),
}));

vi.mock('../../src/db.js', () => ({ pool: mocks.pool }));
vi.mock('../../src/services/disponibilidad.service.js', () => ({
    recetasQueAprovechanDespensa: mocks.recetasQueAprovechanDespensa,
    cargarDespensa: mocks.cargarDespensa,
    cargarRecetas: mocks.cargarRecetas,
}));
vi.mock('../../src/services/recomendaciones.service.js', () => ({
    obtenerRecomendaciones: mocks.obtenerRecomendaciones,
}));
vi.mock('../../src/services/unidades.service.js', () => ({
    sumar: mocks.sumar,
    cantidadQueFalta: mocks.cantidadQueFalta,
}));

const USUARIO = 7;
const FECHA = '2026-12-07';

function crearClient(handlers = []) {
    const client = {
        query: vi.fn(async (sql, params) => {
            const encontrado = handlers.find(([re]) => re.test(sql));
            if (!encontrado) return { rows: [], rowCount: 0 };
            const respuesta = encontrado[1];
            return typeof respuesta === 'function' ? respuesta(sql, params) : respuesta;
        }),
        release: vi.fn(),
    };
    mocks.pool.connect.mockResolvedValue(client);
    return client;
}

const sqls = (client) => client.query.mock.calls.map(([sql]) => String(sql).trim());
const llamadasA = (client, re) => client.query.mock.calls.filter(([sql]) => re.test(sql));

const preparar = () => {
    vi.resetAllMocks();

    mocks.sumar.mockImplementation((a, b) =>
        a.unidad === b.unidad
            ? { cantidad: a.cantidad + b.cantidad, unidad: a.unidad }
            : null
    );
    mocks.cantidadQueFalta.mockImplementation((linea, existencia) => {
        if (!existencia || existencia.cantidad === null || existencia.unidad !== linea.unidad) {
            return linea;
        }
        return { cantidad: linea.cantidad - existencia.cantidad, unidad: linea.unidad };
    });
};
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

describe('validarFechaInicio', () => {
    it('acepta un lunes válido, rechaza una fecha válida que no es lunes, rechaza una fecha que no existe (31 de febrero), rechaza formatos incorrectos y rechaza valores que no son texto', () => {
      expect(validarFechaInicio('2026-12-07')).toBe(true);

      reiniciar();

      expect(validarFechaInicio('2026-12-08')).toBe(false);

      reiniciar();

      expect(validarFechaInicio('2026-02-31')).toBe(false);

      reiniciar();

      expect(validarFechaInicio('07-12-2026')).toBe(false);
      expect(validarFechaInicio('2026-1-7')).toBe(false);
      expect(validarFechaInicio('')).toBe(false);

      reiniciar();

      expect(validarFechaInicio(undefined)).toBe(false);
      expect(validarFechaInicio(null)).toBe(false);
      expect(validarFechaInicio(20261207)).toBe(false);
    });
});

describe('obtenerMenuSemana', () => {
    it('devuelve un menú vacío si la semana no está guardada y devuelve el menú con los platos en el formato esperado', async () => {
      {
        mocks.pool.query.mockResolvedValueOnce({ rows: [] });

        const menu = await obtenerMenuSemana(USUARIO, FECHA);

        expect(menu).toEqual({ fecha_inicio: FECHA, num_personas: 1, platos: [] });
        expect(mocks.pool.query).toHaveBeenCalledTimes(1);
        expect(mocks.pool.query.mock.calls[0][1]).toEqual([USUARIO, FECHA]);
      }

      reiniciar();

      {
        mocks.pool.query
            .mockResolvedValueOnce({ rows: [{ id: 10, fecha_inicio: FECHA, num_personas: 3 }] })
            .mockResolvedValueOnce({
                rows: [
                    {
                        dia: 1,
                        franja: 'comida',
                        completado: false,
                        receta_id: 5,
                        titulo: 'Crepes',
                        imagen_url: 'crepes.jpg',
                        tiempo_preparacion_min: 20,
                    },
                ],
            });

        const menu = await obtenerMenuSemana(USUARIO, FECHA);

        expect(mocks.pool.query.mock.calls[1][1]).toEqual([10]);
        expect(menu).toEqual({
            fecha_inicio: FECHA,
            num_personas: 3,
            platos: [
                {
                    dia: 1,
                    franja: 'comida',
                    completado: false,
                    receta: {
                        id: 5,
                        titulo: 'Crepes',
                        imagen_url: 'crepes.jpg',
                        tiempo_preparacion_min: 20,
                    },
                },
            ],
        });
      }
    });
});

describe('guardarMenuSemana', () => {
    const platos = [
        { dia: 1, franja: 'comida', receta_id: 5 },
        { dia: 1, franja: 'cena', receta_id: 6 },
    ];

    it('guarda el menú y los platos dentro de una transacción, conserva completado si el hueco sigue con la misma receta, no conserva completado si el hueco ahora tiene otra receta y hace ROLLBACK, libera el cliente y propaga el error si algo falla', async () => {
      {
        const client = crearClient([[/INSERT INTO public\.menu \(/, { rows: [{ id: 10 }] }]]);
        mocks.pool.query.mockResolvedValueOnce({ rows: [] });

        const resultado = await guardarMenuSemana(USUARIO, FECHA, 2, platos);

        const todas = sqls(client);
        expect(todas[0]).toBe('BEGIN');
        expect(todas).toContain('COMMIT');
        expect(todas).not.toContain('ROLLBACK');
        expect(client.release).toHaveBeenCalledTimes(1);

        const [, paramsMenu] = llamadasA(client, /INSERT INTO public\.menu \(/)[0];
        expect(paramsMenu).toEqual([USUARIO, FECHA, 2]);

        expect(llamadasA(client, /DELETE FROM public\.menu_plato/)[0][1]).toEqual([10]);
        expect(llamadasA(client, /INSERT INTO public\.menu_plato/)).toHaveLength(2);

        expect(resultado).toEqual({ fecha_inicio: FECHA, num_personas: 1, platos: [] });
      }

      reiniciar();

      {
        const client = crearClient([
            [/INSERT INTO public\.menu \(/, { rows: [{ id: 10 }] }],
            [/SELECT dia, franja, receta_id/, { rows: [{ dia: 1, franja: 'comida', receta_id: '5' }] }],
        ]);
        mocks.pool.query.mockResolvedValueOnce({ rows: [] });

        const platosConCompletado = [
            { ...platos[0], completado: true },
            platos[1],
        ];

        await guardarMenuSemana(USUARIO, FECHA, 2, platosConCompletado);

        const inserts = llamadasA(client, /INSERT INTO public\.menu_plato/).map(([, p]) => p);
        expect(inserts).toEqual([
            [10, 5, 1, 'comida', true],
            [10, 6, 1, 'cena', false],
        ]);
      }

      reiniciar();

      {
        const client = crearClient([
            [/INSERT INTO public\.menu \(/, { rows: [{ id: 10 }] }],
            [/SELECT dia, franja, receta_id/, { rows: [{ dia: 1, franja: 'comida', receta_id: 99 }] }],
        ]);
        mocks.pool.query.mockResolvedValueOnce({ rows: [] });

        await guardarMenuSemana(USUARIO, FECHA, 2, platos);

        const inserts = llamadasA(client, /INSERT INTO public\.menu_plato/).map(([, p]) => p);
        expect(inserts[0]).toEqual([10, 5, 1, 'comida', false]);
      }

      reiniciar();

      {
        const client = crearClient([
            [/INSERT INTO public\.menu \(/, { rows: [{ id: 10 }] }],
            [
                /INSERT INTO public\.menu_plato/,
                () => {
                    throw new Error('fallo en la base de datos');
                },
            ],
        ]);

        await expect(guardarMenuSemana(USUARIO, FECHA, 2, platos)).rejects.toThrow(
            'fallo en la base de datos'
        );

        const todas = sqls(client);
        expect(todas).toContain('ROLLBACK');
        expect(todas).not.toContain('COMMIT');
        expect(client.release).toHaveBeenCalledTimes(1);
      }
    });
});

describe('obtenerPropuestas', () => {
    describe('con priorizarDespensa', () => {
        it('usa solo la despensa (no el recomendador) y marca aprovecha_despensa', async () => {
          mocks.recetasQueAprovechanDespensa.mockResolvedValue([
              { id: 1, titulo: 'A', imagen_url: 'a.jpg', tiempo_preparacion_min: 10 },
              { id: 2, titulo: 'B', imagen_url: 'b.jpg', tiempo_preparacion_min: 20 },
          ]);

          const propuestas = await obtenerPropuestas(USUARIO, {
              limite: 5,
              excluir: [],
              priorizarDespensa: true,
              personas: 4,
          });

          expect(mocks.recetasQueAprovechanDespensa).toHaveBeenCalledWith(USUARIO, { raciones: 4 });
          expect(mocks.obtenerRecomendaciones).not.toHaveBeenCalled();
          expect(propuestas).toEqual([
              { id: 1, titulo: 'A', imagen_url: 'a.jpg', tiempo_preparacion_min: 10, aprovecha_despensa: true },
              { id: 2, titulo: 'B', imagen_url: 'b.jpg', tiempo_preparacion_min: 20, aprovecha_despensa: true },
          ]);
        });
    });

    describe('sin priorizarDespensa', () => {
        it('usa el recomendador (recetaId) y marca aprovecha_despensa a false y limita a 50 el número de candidatas que pide al recomendador', async () => {
          mocks.obtenerRecomendaciones.mockResolvedValue([
              { recetaId: 3, titulo: 'C', imagen_url: 'c.jpg', tiempo_preparacion_min: 15 },
          ]);

          const propuestas = await obtenerPropuestas(USUARIO, {
              limite: 5,
              excluir: [1, 2],
              priorizarDespensa: false,
              personas: 2,
          });

          expect(mocks.recetasQueAprovechanDespensa).not.toHaveBeenCalled();
          expect(mocks.obtenerRecomendaciones).toHaveBeenCalledWith(USUARIO, {
              filtros: {},
              limite: 7, 
          });
          expect(propuestas).toEqual([
              { id: 3, titulo: 'C', imagen_url: 'c.jpg', tiempo_preparacion_min: 15, aprovecha_despensa: false },
          ]);

          reiniciar();

          mocks.obtenerRecomendaciones.mockResolvedValue([]);

          await obtenerPropuestas(USUARIO, {
              limite: 60,
              excluir: [],
              priorizarDespensa: false,
              personas: 2,
          });

          expect(mocks.obtenerRecomendaciones.mock.calls[0][1].limite).toBe(50);
        });
    });

    it('descarta las excluidas, las repetidas y las que no tienen id válido y se detiene al llegar al límite', async () => {
      {
        mocks.recetasQueAprovechanDespensa.mockResolvedValue([
            { id: 1, titulo: 'Excluida' },
            { id: 2, titulo: 'Buena' },
            { id: 2, titulo: 'Repetida' },
            { id: 'abc', titulo: 'Id no numérico' },
            { titulo: 'Sin id' },
            { id: '3', titulo: 'Id como texto' },
        ]);

        const propuestas = await obtenerPropuestas(USUARIO, {
            limite: 10,
            excluir: [1],
            priorizarDespensa: true,
            personas: 2,
        });

        expect(propuestas.map((p) => p.id)).toEqual([2, 3]);
        expect(propuestas.map((p) => p.titulo)).toEqual(['Buena', 'Id como texto']);
      }

      reiniciar();

      {
        mocks.recetasQueAprovechanDespensa.mockResolvedValue([
            { id: 1, titulo: 'A' },
            { id: 2, titulo: 'B' },
            { id: 3, titulo: 'C' },
        ]);

        const propuestas = await obtenerPropuestas(USUARIO, {
            limite: 2,
            excluir: [],
            priorizarDespensa: true,
            personas: 2,
        });

        expect(propuestas.map((p) => p.id)).toEqual([1, 2]);
      }
    });
});

describe('generarListaCompra', () => {
    const recetas = [
        {
            id: 1,
            raciones: 4,
            ingredientes: [
                { ingredienteId: 100, nombre: 'Harina', cantidad: 200, unidad: 'g' },
                { ingredienteId: 101, nombre: 'Sal', cantidad: null, unidad: null },
            ],
        },
        {
            id: 2,
            raciones: 2,
            ingredientes: [{ ingredienteId: 100, nombre: 'Harina', cantidad: 100, unidad: 'g' }],
        },
    ];

    function prepararMenu() {
        mocks.pool.query
            .mockResolvedValueOnce({ rows: [{ id: 10, num_personas: 2 }] }) 
            .mockResolvedValueOnce({ rows: [{ receta_id: 1 }, { receta_id: 1 }, { receta_id: 2 }] }) 
            .mockResolvedValueOnce({ rows: [] }); 
        mocks.cargarRecetas.mockResolvedValue(recetas);
    }

    const insertsLista = (client) =>
        llamadasA(client, /INSERT INTO public\.lista_compra/).map(([, p]) => p);

    it('devuelve null si la semana no tiene menú guardado, suma ingredientes ajustados a las personas, contando recetas repetidas y descuenta de la despensa una sola vez sobre el total', async () => {
      mocks.pool.query.mockResolvedValueOnce({ rows: [] });

      const lista = await generarListaCompra(USUARIO, FECHA, true);

      expect(lista).toBeNull();
      expect(mocks.pool.connect).not.toHaveBeenCalled();

      reiniciar();

      {
        prepararMenu();
        const client = crearClient();

        await generarListaCompra(USUARIO, FECHA, false);

        expect(insertsLista(client)).toEqual([
            [10, 100, 300, 'g'],
            [10, 101, null, null],
        ]);
        expect(mocks.cargarDespensa).not.toHaveBeenCalled();
      }

      reiniciar();

      {
        prepararMenu();
        mocks.cargarDespensa.mockResolvedValue(new Map([[100, { cantidad: 100, unidad: 'g' }]]));
        const client = crearClient();

        await generarListaCompra(USUARIO, FECHA, true);

        expect(mocks.cargarDespensa).toHaveBeenCalledWith(USUARIO);
        expect(insertsLista(client)).toEqual([
            [10, 100, 200, 'g'], 
            [10, 101, null, null],
        ]);
      }
    });

    it('no incluye lo que la despensa ya cubre (ni lo que no tiene cantidad si está en despensa), sustituye la lista anterior y confirma la transacción y si todos los platos están completados guarda una lista vacía', async () => {
      {
        prepararMenu();
        mocks.cargarDespensa.mockResolvedValue(
            new Map([
                [100, { cantidad: 500, unidad: 'g' }],
                [101, { cantidad: null, unidad: null }],
            ])
        );
        const client = crearClient();

        await generarListaCompra(USUARIO, FECHA, true);

        expect(insertsLista(client)).toEqual([]);
      }

      reiniciar();

      {
        prepararMenu();
        const client = crearClient();

        await generarListaCompra(USUARIO, FECHA, false);

        const todas = sqls(client);
        expect(todas[0]).toBe('BEGIN');
        expect(todas).toContain('COMMIT');
        expect(llamadasA(client, /DELETE FROM public\.lista_compra/)[0][1]).toEqual([10]);
        expect(client.release).toHaveBeenCalledTimes(1);
      }

      reiniciar();

      {
        mocks.pool.query
            .mockResolvedValueOnce({ rows: [{ id: 10, num_personas: 2 }] })
            .mockResolvedValueOnce({ rows: [] }) 
            .mockResolvedValueOnce({ rows: [] });
        const client = crearClient();

        const lista = await generarListaCompra(USUARIO, FECHA, true);

        expect(mocks.cargarRecetas).not.toHaveBeenCalled();
        expect(insertsLista(client)).toEqual([]);
        expect(llamadasA(client, /DELETE FROM public\.lista_compra/)).toHaveLength(1);
        expect(lista).toEqual({ fecha_inicio: FECHA, items: [] });
      }
    });

    it('hace ROLLBACK y propaga el error si falla al guardar', async () => {
      mocks.pool.query
          .mockResolvedValueOnce({ rows: [{ id: 10, num_personas: 2 }] })
          .mockResolvedValueOnce({ rows: [{ receta_id: 1 }] });
      mocks.cargarRecetas.mockResolvedValue(recetas);
      const client = crearClient([
          [
              /INSERT INTO public\.lista_compra/,
              () => {
                  throw new Error('fallo al insertar');
              },
          ],
      ]);

      await expect(generarListaCompra(USUARIO, FECHA, false)).rejects.toThrow('fallo al insertar');

      const todas = sqls(client);
      expect(todas).toContain('ROLLBACK');
      expect(todas).not.toContain('COMMIT');
      expect(client.release).toHaveBeenCalledTimes(1);
    });
});

describe('obtenerListaCompra', () => {
    it('convierte los tipos numéricos y mantiene los null y devuelve una lista vacía si no hay líneas', async () => {
      mocks.pool.query.mockResolvedValueOnce({
          rows: [
              { id: 1, ingrediente_id: '100', nombre: 'Harina', cantidad: '2.50', unidad: 'kg', comprado: false },
              { id: 2, ingrediente_id: '101', nombre: 'Sal', cantidad: null, unidad: null, comprado: true },
          ],
      });

      const lista = await obtenerListaCompra(USUARIO, FECHA);

      expect(mocks.pool.query.mock.calls[0][1]).toEqual([USUARIO, FECHA]);
      expect(lista).toEqual({
          fecha_inicio: FECHA,
          items: [
              { id: 1, ingrediente_id: 100, nombre: 'Harina', cantidad: 2.5, unidad: 'kg', comprado: false },
              { id: 2, ingrediente_id: 101, nombre: 'Sal', cantidad: null, unidad: null, comprado: true },
          ],
      });

      reiniciar();

      mocks.pool.query.mockResolvedValueOnce({ rows: [] });

      expect(await obtenerListaCompra(USUARIO, FECHA)).toEqual({ fecha_inicio: FECHA, items: [] });
    });
});

describe('actualizarItemLista', () => {
    it('devuelve null si la línea no existe o no es del usuario, pasa null en los campos no indicados y devuelve la lista actualizada, permite cambiar solo la cantidad y respeta comprado = false (no lo confunde con "no indicado")', async () => {
      {
        mocks.pool.query.mockResolvedValueOnce({ rowCount: 0 });

        const resultado = await actualizarItemLista(USUARIO, FECHA, 99, { comprado: true });

        expect(resultado).toBeNull();
        expect(mocks.pool.query).toHaveBeenCalledTimes(1);
      }

      reiniciar();

      {
        mocks.pool.query
            .mockResolvedValueOnce({ rowCount: 1 })
            .mockResolvedValueOnce({ rows: [] });

        const resultado = await actualizarItemLista(USUARIO, FECHA, 5, { comprado: true });

        expect(mocks.pool.query.mock.calls[0][1]).toEqual([true, null, 5, USUARIO, FECHA]);
        expect(resultado).toEqual({ fecha_inicio: FECHA, items: [] });
      }

      reiniciar();

      mocks.pool.query
          .mockResolvedValueOnce({ rowCount: 1 })
          .mockResolvedValueOnce({ rows: [] });

      await actualizarItemLista(USUARIO, FECHA, 5, { cantidad: 3 });

      expect(mocks.pool.query.mock.calls[0][1]).toEqual([null, 3, 5, USUARIO, FECHA]);

      reiniciar();

      mocks.pool.query
          .mockResolvedValueOnce({ rowCount: 1 })
          .mockResolvedValueOnce({ rows: [] });

      await actualizarItemLista(USUARIO, FECHA, 5, { comprado: false });

      expect(mocks.pool.query.mock.calls[0][1]).toEqual([false, null, 5, USUARIO, FECHA]);
    });
});

describe('eliminarItemLista', () => {
    it('devuelve null si la línea no existe o no es del usuario y borra la línea y devuelve la lista actualizada', async () => {
      mocks.pool.query.mockResolvedValueOnce({ rowCount: 0 });

      expect(await eliminarItemLista(USUARIO, FECHA, 99)).toBeNull();

      reiniciar();

      mocks.pool.query
          .mockResolvedValueOnce({ rowCount: 1 })
          .mockResolvedValueOnce({ rows: [] });

      const resultado = await eliminarItemLista(USUARIO, FECHA, 5);

      expect(mocks.pool.query.mock.calls[0][1]).toEqual([5, USUARIO, FECHA]);
      expect(resultado).toEqual({ fecha_inicio: FECHA, items: [] });
    });
});

describe('completarPlato / completarSemana', () => {
    const reMenu = /SELECT id, num_personas/;
    const reCompletar = /UPDATE public\.menu_plato/;
    const reExiste = /SELECT 1 FROM public\.menu_plato/;
    const reDespensaSelect = /FROM public\.despensa/;
    const reDespensaUpdate = /UPDATE public\.despensa/;
    const reDespensaDelete = /DELETE FROM public\.despensa/;

    const recetaCrepes = {
        id: 1,
        raciones: 2,
        ingredientes: [
            { ingredienteId: 100, cantidad: 200, unidad: 'g' },
            { ingredienteId: 101, cantidad: 50, unidad: 'g' },
        ],
    };

    const filasDespensa = [
        { ingrediente_id: '100', cantidad: '500', unidad: 'g' },
        { ingrediente_id: '101', cantidad: '50', unidad: 'g' },
    ];

    const prepararPrueba = () => {
        mocks.pool.query.mockResolvedValue({ rows: [] });
    };
    beforeEach(prepararPrueba);

    function reiniciar() {
      vi.clearAllMocks();
      preparar();
      prepararPrueba();
    }

    it('completa un plato y descuenta/agota ingredientes de la despensa, ajusta lo descontado a las personas del menú, completarSemana completa todos los platos (sin filtrar por hueco) y no toca la despensa si no hay platos nuevos que completar', async () => {
      {
        mocks.cargarRecetas.mockResolvedValue([recetaCrepes]);
        const client = crearClient([
            [reMenu, { rows: [{ id: 10, num_personas: 2 }] }],
            [reCompletar, { rows: [{ receta_id: 1 }] }],
            [reDespensaSelect, { rows: filasDespensa }],
        ]);

        const resultado = await completarPlato(USUARIO, FECHA, 2, 'comida');

        const [sqlCompletar, paramsCompletar] = llamadasA(client, reCompletar)[0];
        expect(sqlCompletar).toContain('AND dia = $2 AND franja = $3');
        expect(paramsCompletar).toEqual([10, 2, 'comida']);

        expect(llamadasA(client, reDespensaUpdate)[0][1]).toEqual([USUARIO, 100, 300]);
        expect(llamadasA(client, reDespensaDelete)[0][1]).toEqual([USUARIO, 101]);

        const todas = sqls(client);
        expect(todas).toContain('COMMIT');
        expect(client.release).toHaveBeenCalledTimes(1);

        expect(resultado.despensa).toEqual({ actualizados: 1, agotados: 1 });
        expect(resultado.menu).toEqual({ fecha_inicio: FECHA, num_personas: 1, platos: [] });
      }

      reiniciar();

      {
        mocks.cargarRecetas.mockResolvedValue([recetaCrepes]); 
        const client = crearClient([
            [reMenu, { rows: [{ id: 10, num_personas: 4 }] }], 
            [reCompletar, { rows: [{ receta_id: 1 }] }],
            [reDespensaSelect, { rows: filasDespensa }],
        ]);

        await completarPlato(USUARIO, FECHA, 2, 'comida');

        expect(llamadasA(client, reDespensaUpdate)[0][1]).toEqual([USUARIO, 100, 100]);
      }

      reiniciar();

      {
        mocks.cargarRecetas.mockResolvedValue([recetaCrepes]);
        const client = crearClient([
            [reMenu, { rows: [{ id: 10, num_personas: 2 }] }],
            [reCompletar, { rows: [{ receta_id: 1 }] }],
            [reDespensaSelect, { rows: filasDespensa }],
        ]);

        await completarSemana(USUARIO, FECHA);

        const [sqlCompletar, paramsCompletar] = llamadasA(client, reCompletar)[0];
        expect(sqlCompletar).not.toContain('dia = $2');
        expect(paramsCompletar).toEqual([10]);
      }

      reiniciar();

      {
        const client = crearClient([
            [reMenu, { rows: [{ id: 10, num_personas: 2 }] }],
            [reCompletar, { rows: [] }],
        ]);

        const resultado = await completarSemana(USUARIO, FECHA);

        expect(mocks.cargarRecetas).not.toHaveBeenCalled();
        expect(llamadasA(client, reDespensaSelect)).toHaveLength(0);
        expect(resultado.despensa).toEqual({ actualizados: 0, agotados: 0 });
        expect(sqls(client)).toContain('COMMIT');
      }
    });

    it('si el hueco ya estaba completado no descuenta dos veces, devuelve null con ROLLBACK si el hueco está vacío, devuelve null con ROLLBACK si la semana no tiene menú y no descuenta si la unidad de la despensa no es compatible', async () => {
      {
        const client = crearClient([
            [reMenu, { rows: [{ id: 10, num_personas: 2 }] }],
            [reCompletar, { rows: [] }],
            [reExiste, { rows: [{ '?column?': 1 }] }], 
        ]);

        const resultado = await completarPlato(USUARIO, FECHA, 2, 'comida');

        expect(resultado.despensa).toEqual({ actualizados: 0, agotados: 0 });
        expect(llamadasA(client, reDespensaUpdate)).toHaveLength(0);
        expect(llamadasA(client, reDespensaDelete)).toHaveLength(0);
        expect(sqls(client)).toContain('COMMIT');
      }

      reiniciar();

      {
        const client = crearClient([
            [reMenu, { rows: [{ id: 10, num_personas: 2 }] }],
            [reCompletar, { rows: [] }],
            [reExiste, { rows: [] }],
        ]);

        const resultado = await completarPlato(USUARIO, FECHA, 2, 'comida');

        expect(resultado).toBeNull();
        expect(sqls(client)).toContain('ROLLBACK');
        expect(sqls(client)).not.toContain('COMMIT');
        expect(client.release).toHaveBeenCalledTimes(1);
      }

      reiniciar();

      {
        const client = crearClient([[reMenu, { rows: [] }]]);

        expect(await completarSemana(USUARIO, FECHA)).toBeNull();
        expect(sqls(client)).toContain('ROLLBACK');
        expect(client.release).toHaveBeenCalledTimes(1);
      }

      reiniciar();

      {
        mocks.cargarRecetas.mockResolvedValue([recetaCrepes]);
        mocks.sumar.mockReturnValue(null); 
        const client = crearClient([
            [reMenu, { rows: [{ id: 10, num_personas: 2 }] }],
            [reCompletar, { rows: [{ receta_id: 1 }] }],
            [reDespensaSelect, { rows: filasDespensa }],
        ]);

        const resultado = await completarSemana(USUARIO, FECHA);

        expect(llamadasA(client, reDespensaUpdate)).toHaveLength(0);
        expect(llamadasA(client, reDespensaDelete)).toHaveLength(0);
        expect(resultado.despensa).toEqual({ actualizados: 0, agotados: 0 });
      }
    });

    it('ignora ingredientes sin cantidad en la receta o en la despensa y hace ROLLBACK, libera el cliente y propaga el error si falla', async () => {
      {
        mocks.cargarRecetas.mockResolvedValue([
            {
                id: 1,
                raciones: 2,
                ingredientes: [
                    { ingredienteId: 100, cantidad: null, unidad: null }, 
                    { ingredienteId: 101, cantidad: 50, unidad: 'g' },
                    { ingredienteId: 102, cantidad: 10, unidad: 'g' }, 
                ],
            },
        ]);
        const client = crearClient([
            [reMenu, { rows: [{ id: 10, num_personas: 2 }] }],
            [reCompletar, { rows: [{ receta_id: 1 }] }],
            [
                reDespensaSelect,
                {
                    rows: [
                        { ingrediente_id: '100', cantidad: '500', unidad: 'g' },
                        { ingrediente_id: '101', cantidad: null, unidad: null },
                    ],
                },
            ],
        ]);

        const resultado = await completarSemana(USUARIO, FECHA);

        expect(llamadasA(client, reDespensaUpdate)).toHaveLength(0);
        expect(llamadasA(client, reDespensaDelete)).toHaveLength(0);
        expect(resultado.despensa).toEqual({ actualizados: 0, agotados: 0 });
      }

      reiniciar();

      {
        mocks.cargarRecetas.mockRejectedValue(new Error('fallo al cargar recetas'));
        const client = crearClient([
            [reMenu, { rows: [{ id: 10, num_personas: 2 }] }],
            [reCompletar, { rows: [{ receta_id: 1 }] }],
        ]);

        await expect(completarSemana(USUARIO, FECHA)).rejects.toThrow('fallo al cargar recetas');

        expect(sqls(client)).toContain('ROLLBACK');
        expect(sqls(client)).not.toContain('COMMIT');
        expect(client.release).toHaveBeenCalledTimes(1);
      }
    });
});