import { describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  globales: [],
  parametros: new Map(),
  autenticar: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => {
    const router = {
      use: middleware => simulados.globales.push(middleware),
      param: (nombre, gestor) => simulados.parametros.set(nombre, gestor),
    };

    for (const metodo of ['get', 'post', 'patch', 'delete']) {
      router[metodo] = (ruta, ...handlers) => {
        simulados.rutas.set(`${metodo} ${ruta}`, handlers.at(-1));
      };
    }

    return router;
  },
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: simulados.autenticar,
}));

vi.mock('../../src/services/recetas-guardadas.service.js', () => ({
  ESTADOS_RECETA: ['pendiente', 'en_preparacion', 'finalizada'],
  listarRecetasGuardadas: vi.fn(),
  guardarReceta: vi.fn(),
  cambiarEstadoReceta: vi.fn(),
  quitarRecetaGuardada: vi.fn(),
}));

await import('../../src/routes/recetas-guardadas.routes.js');
const servicios = await import('../../src/services/recetas-guardadas.service.js');

const servicioDe = {
  'get /': 'listarRecetasGuardadas',
  'post /:recetaId': 'guardarReceta',
  'patch /:recetaId': 'cambiarEstadoReceta',
  'delete /:recetaId': 'quitarRecetaGuardada',
};

const fallo = new Error('BD caída');

function respuesta() {
  return Object.fromEntries(['status', 'json', 'send'].map(metodo => [metodo, vi.fn().mockReturnThis()]));
}

async function probar([clave, entrada, resultado, esperado]) {
  const funcion = servicios[servicioDe[clave]];
  funcion.mockReset();

  if (resultado instanceof Error) funcion.mockRejectedValue(resultado);
  else funcion.mockResolvedValue(resultado);

  const req = { usuario: { id: 7 }, query: {}, recetaGuardadaId: 3, ...entrada };
  const res = respuesta();
  const next = vi.fn();

  await simulados.rutas.get(clave)(req, res, next);

  if (esperado === 'next') {
    expect(next, clave).toHaveBeenCalledWith(resultado);
  } else {
    expect(res.status.mock.calls[0]?.[0] ?? 200, `${clave} ${JSON.stringify(entrada)}`).toBe(esperado);
    expect(funcion.mock.calls.length > 0, clave).toBe(esperado !== 400);
  }
}

describe('Rutas de recetas guardadas', () => {
  it('validan el identificador y el estado, y traducen los resultados del servicio', async () => {
    expect(simulados.globales).toEqual([simulados.autenticar]);

    const validarId = simulados.parametros.get('recetaId');
    const req = {};
    const res = respuesta();
    const next = vi.fn();

    validarId(req, res, next, '0');
    expect(res.status).toHaveBeenCalledWith(400);
    validarId(req, res, next, '12');
    expect(req.recetaGuardadaId).toBe(12);
    expect(next).toHaveBeenCalledOnce();

    const pasos = [
      ['get /', { query: { estado: 'otro' } }, [], 400],
      ['get /', { query: { estado: 'pendiente' } }, [], 200],
      ['get /', {}, fallo, 'next'],
      ['post /:recetaId', {}, { receta_id: 3 }, 201],
      ['post /:recetaId', {}, null, 409],
      ['post /:recetaId', {}, Object.assign(new Error('fk'), { code: '23503', constraint: 'fk_recetas_guardadas_receta' }), 404],
      ['post /:recetaId', {}, fallo, 'next'],
      ['patch /:recetaId', { body: { estado: 'cocinada' } }, null, 400],
      ['patch /:recetaId', { body: { estado: 'finalizada' } }, null, 404],
      ['patch /:recetaId', { body: { estado: 'finalizada' } }, { receta_id: 3 }, 200],
      ['patch /:recetaId', { body: { estado: 'finalizada' } }, fallo, 'next'],
      ['delete /:recetaId', {}, false, 404],
      ['delete /:recetaId', {}, true, 204],
      ['delete /:recetaId', {}, fallo, 'next'],
    ];

    for (const paso of pasos) {
      await probar(paso);
    }
  });
});
