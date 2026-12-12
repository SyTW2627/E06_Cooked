import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  requerirAutenticacion: vi.fn(),
  obtenerPreferencias: vi.fn(),
  guardarPreferencias: vi.fn(),
  obtenerRecomendaciones: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => {
    const router = {};

    for (const metodo of ['get', 'post', 'patch', 'put']) {
      router[metodo] = (ruta, ...handlers) => {
        simulados.rutas.set(`${metodo} ${ruta}`, handlers);
        return router;
      };
    }

    return router;
  },
}));

vi.mock('../../src/db.js', () => ({
  pool: { query: vi.fn() },
}));

vi.mock('argon2', () => ({
  default: {
    hash: vi.fn(),
    verify: vi.fn(),
    argon2id: 2,
  },
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: simulados.requerirAutenticacion,
}));

vi.mock('../../src/middleware/avatar.middleware.js', () => ({
  recibirAvatar: vi.fn(),
  guardarAvatar: vi.fn(),
}));

vi.mock('../../src/services/estadisticas.service.js', () => ({
  obtenerEstadisticasPerfil: vi.fn(),
}));

vi.mock('../../src/services/resenas.service.js', () => ({
  listarMisResenas: vi.fn(),
}));

vi.mock('../../src/services/perfil.service.js', () => ({
  prepararCambiosPerfil: vi.fn(),
}));

vi.mock('../../src/services/preferencias.service.js', () => ({
  obtenerPreferencias: simulados.obtenerPreferencias,
  guardarPreferencias: simulados.guardarPreferencias,
}));

vi.mock('../../src/services/recomendaciones.service.js', () => ({
  obtenerRecomendaciones: simulados.obtenerRecomendaciones,
}));

await import('../../src/routes/usuario.routes.js');

let req;
let res;
let next;

const preparar = () => {
  vi.resetAllMocks();

  req = {
    usuario: { id: 7 },
    query: {},
    body: {},
  };

  res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };

  next = vi.fn();

  simulados.obtenerRecomendaciones.mockResolvedValue([]);
};
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

async function ejecutar(clave) {
  await simulados.rutas.get(clave).at(-1)(req, res, next);
}

function comprobarErrorInesperado(error) {
  expect(next).toHaveBeenCalledExactlyOnceWith(error);
  expect(res.status).not.toHaveBeenCalled();
  expect(res.json).not.toHaveBeenCalled();
}

describe('Autenticación de preferencias y recomendaciones', () => {
  it('protege con el middleware de autenticación', () => {
    for (const clave of [
      'get /me/preferencias',
      'put /me/preferencias',
      'get /me/recomendaciones',
    ]) {
      reiniciar();


          expect(simulados.rutas.get(clave)).toEqual([
            simulados.requerirAutenticacion,
            expect.any(Function),
          ]);
    }
  });
});

describe('GET /api/usuario/me/preferencias', () => {
  it('devuelve las preferencias del usuario autenticado', async () => {
    for (const preferencias of [
      {
        categorias_favoritas: [2, 5],
        ingredientes_excluidos: [10],
      },
      {
        categorias_favoritas: [],
        ingredientes_excluidos: [],
      },
    ]) {
      reiniciar();


            simulados.obtenerPreferencias.mockResolvedValue(preferencias);

            req.query = { usuario_id: '99' };

            await ejecutar('get /me/preferencias');

            expect(simulados.obtenerPreferencias)
              .toHaveBeenCalledExactlyOnceWith(7);

            expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
            expect(res.json).toHaveBeenCalledExactlyOnceWith({
              preferencias,
            });
            expect(next).not.toHaveBeenCalled();
    }
  });

  it('envía un fallo del servicio al gestor de errores', async () => {

        const error = new Error(
          'No se pudieron consultar las preferencias'
        );

        simulados.obtenerPreferencias.mockRejectedValue(error);

        await ejecutar('get /me/preferencias');

        comprobarErrorInesperado(error);
  });
});

describe('PUT /api/usuario/me/preferencias', () => {
  it('guarda para el usuario autenticado y devuelve las preferencias del servicio, permite vaciar las dos listas de preferencias, responde 400 con el mensaje de validación del servicio y envía un fallo inesperado al gestor de errores', async () => {
    {

          req.query = { usuario_id: '99' };

          req.body = {
            categorias_favoritas: [5, 2],
            ingredientes_excluidos: [10],
          };

          const preferencias = {
            categorias_favoritas: [2, 5],
            ingredientes_excluidos: [10],
          };

          simulados.guardarPreferencias.mockResolvedValue(preferencias);

          await ejecutar('put /me/preferencias');

          expect(simulados.guardarPreferencias)
            .toHaveBeenCalledExactlyOnceWith(7, req.body);

          expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
          expect(res.json).toHaveBeenCalledExactlyOnceWith({
            message: 'Preferencias actualizadas correctamente.',
            preferencias,
          });
          expect(next).not.toHaveBeenCalled();
    }

    reiniciar();


        req.body = {
          categorias_favoritas: [],
          ingredientes_excluidos: [],
        };

        simulados.guardarPreferencias.mockResolvedValue(req.body);

        await ejecutar('put /me/preferencias');

        expect(simulados.guardarPreferencias)
          .toHaveBeenCalledExactlyOnceWith(7, req.body);

        expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
        expect(res.json).toHaveBeenCalledExactlyOnceWith({
          message: 'Preferencias actualizadas correctamente.',
          preferencias: req.body,
        });
        expect(next).not.toHaveBeenCalled();

    reiniciar();

    {

          const error = Object.assign(
            new Error(
              'categorias_favoritas no puede contener duplicados.'
            ),
            { status: 400 }
          );

          req.body = {
            categorias_favoritas: [2, 2],
            ingredientes_excluidos: [],
          };

          simulados.guardarPreferencias.mockRejectedValue(error);

          await ejecutar('put /me/preferencias');

          expect(simulados.guardarPreferencias)
            .toHaveBeenCalledExactlyOnceWith(7, req.body);

          expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
          expect(res.json).toHaveBeenCalledExactlyOnceWith({
            error: error.message,
          });
          expect(next).not.toHaveBeenCalled();
    }

    reiniciar();

    {

          const error = new Error(
            'No se pudieron guardar las preferencias'
          );

          simulados.guardarPreferencias.mockRejectedValue(error);

          await ejecutar('put /me/preferencias');

          comprobarErrorInesperado(error);
    }
  });
});

describe('GET /api/usuario/me/recomendaciones', () => {
  it('usa el usuario autenticado, límite 6 y conserva los resultados del servicio y convierte el límite y todos los filtros de la query a números', async () => {

        const recomendaciones = [
          {
            recetaId: 20,
            titulo: 'Ensalada',
            puntuacion: 0.9,
          },
          {
            recetaId: 4,
            titulo: 'Sopa',
            puntuacion: 0.7,
          },
        ];

        simulados.obtenerRecomendaciones.mockResolvedValue(
          recomendaciones
        );

        await ejecutar('get /me/recomendaciones');

        expect(simulados.obtenerRecomendaciones)
          .toHaveBeenCalledExactlyOnceWith(
            7,
            { filtros: {}, limite: 6 }
          );

        expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
        expect(res.json).toHaveBeenCalledExactlyOnceWith({
          recomendaciones,
        });
        expect(next).not.toHaveBeenCalled();

    reiniciar();


        req.query = {
          limite: '3',
          tiempo_max: '30',
          kcal_max: '600',
          categoria: '2',
        };

        await ejecutar('get /me/recomendaciones');

        expect(simulados.obtenerRecomendaciones)
          .toHaveBeenCalledExactlyOnceWith(7, {
            filtros: {
              tiempoMax: 30,
              kcalMax: 600,
              categoria: 2,
            },
            limite: 3,
          });

        expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
        expect(next).not.toHaveBeenCalled();
  });

  it('permite aplicar un único filtro', async () => {
    for (const [query, filtros] of [
      [{ tiempo_max: '30' }, { tiempoMax: 30 }],
      [{ kcal_max: '600' }, { kcalMax: 600 }],
      [{ categoria: '2' }, { categoria: 2 }],
    ]) {
      reiniciar();


            req.query = query;

            await ejecutar('get /me/recomendaciones');

            expect(simulados.obtenerRecomendaciones)
              .toHaveBeenCalledExactlyOnceWith(
                7,
                { filtros, limite: 6 }
              );

            expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
            expect(next).not.toHaveBeenCalled();
    }
  });

  it('acepta el límite máximo de 50 resultados, acepta el mayor identificador de categoría permitido por PostgreSQL y devuelve 200 y una lista vacía cuando no hay resultados', async () => {

        req.query = { limite: '50' };

        await ejecutar('get /me/recomendaciones');

        expect(simulados.obtenerRecomendaciones)
          .toHaveBeenCalledExactlyOnceWith(
            7,
            { filtros: {}, limite: 50 }
          );

        expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
        expect(next).not.toHaveBeenCalled();

    reiniciar();


        req.query = { categoria: '2147483647' };

        await ejecutar('get /me/recomendaciones');

        expect(simulados.obtenerRecomendaciones)
          .toHaveBeenCalledExactlyOnceWith(
            7,
            {
              filtros: { categoria: 2147483647 },
              limite: 6,
            }
          );

        expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
        expect(next).not.toHaveBeenCalled();

    reiniciar();


        await ejecutar('get /me/recomendaciones');

        expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
        expect(res.json).toHaveBeenCalledExactlyOnceWith({
          recomendaciones: [],
        });
        expect(next).not.toHaveBeenCalled();
  });

  it('rechaza el parámetro no permitido antes de llamar al servicio', async () => {
    for (const campo of ['usuario_id', 'tiempoMax']) {
      reiniciar();


            req.query = { [campo]: '99' };

            await ejecutar('get /me/recomendaciones');

            expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
            expect(res.json).toHaveBeenCalledExactlyOnceWith({
              error:
                'Los parámetros permitidos son limite, tiempo_max, kcal_max, categoria, proteinas_min, hidratos_max y grasas_max.',
            });
            expect(simulados.obtenerRecomendaciones)
              .not.toHaveBeenCalled();
            expect(next).not.toHaveBeenCalled();
    }
  });

  it('rechaza = antes de llamar al servicio (parte 1 de 2)', async () => {
    for (const [campo, valor] of [
      ['limite', '0'],
      ['limite', '-1'],
      ['limite', '1.5'],
      ['limite', '1e1'],
      ['tiempo_max', 'texto'],
      ['tiempo_max', '-30'],
    ]) {
      reiniciar();


            req.query = { [campo]: valor };

            await ejecutar('get /me/recomendaciones');

            expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
            expect(res.json).toHaveBeenCalledExactlyOnceWith({
              error: `${campo} debe ser un entero positivo válido.`,
            });
            expect(simulados.obtenerRecomendaciones)
              .not.toHaveBeenCalled();
            expect(next).not.toHaveBeenCalled();
    }
  });

  it('rechaza = antes de llamar al servicio (parte 2 de 2)', async () => {
    for (const [campo, valor] of [
      ['kcal_max', ''],
      ['kcal_max', ' 500 '],
      ['categoria', '9007199254740992'],
      ['limite', ['1', '2']],
      ['tiempo_max', { max: '30' }],
      ['kcal_max', 500],
    ]) {
      reiniciar();


            req.query = { [campo]: valor };

            await ejecutar('get /me/recomendaciones');

            expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
            expect(res.json).toHaveBeenCalledExactlyOnceWith({
              error: `${campo} debe ser un entero positivo válido.`,
            });
            expect(simulados.obtenerRecomendaciones)
              .not.toHaveBeenCalled();
            expect(next).not.toHaveBeenCalled();
    }
  });

  it('rechaza un límite superior a 50 sin calcular recomendaciones, rechaza un identificador de categoría fuera del rango de PostgreSQL y envía los fallos del servicio al gestor de errores', async () => {

        req.query = { limite: '51' };

        await ejecutar('get /me/recomendaciones');

        expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
        expect(res.json).toHaveBeenCalledExactlyOnceWith({
          error: 'El límite no puede superar 50 recomendaciones.',
        });
        expect(simulados.obtenerRecomendaciones)
          .not.toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();

    reiniciar();


        req.query = { categoria: '2147483648' };

        await ejecutar('get /me/recomendaciones');

        expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
        expect(res.json).toHaveBeenCalledExactlyOnceWith({
          error: 'El identificador de categoría no es válido.',
        });
        expect(simulados.obtenerRecomendaciones)
          .not.toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();

    reiniciar();

    {

          const error = new Error(
            'No se pudieron obtener las recomendaciones'
          );

          simulados.obtenerRecomendaciones.mockRejectedValue(error);

          await ejecutar('get /me/recomendaciones');

          comprobarErrorInesperado(error);
    }
  });
});