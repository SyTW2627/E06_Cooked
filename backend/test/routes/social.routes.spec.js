import { describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  globales: [],
  autenticar: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => {
    const router = { use: middleware => simulados.globales.push(middleware) };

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

vi.mock('../../src/services/social.service.js', () => ({
  buscarUsuarios: vi.fn(),
  listarAmigos: vi.fn(),
  enviarSolicitud: vi.fn(),
  listarSolicitudes: vi.fn(),
  aceptarSolicitud: vi.fn(),
  eliminarSolicitudPendiente: vi.fn(),
  eliminarAmistad: vi.fn(),
  compartirReceta: vi.fn(),
  listarRecetasCompartidas: vi.fn(),
  eliminarRecetaCompartida: vi.fn(),
}));

await import('../../src/routes/social.routes.js');
const servicios = await import('../../src/services/social.service.js');

const servicioDe = {
  'get /usuarios': 'buscarUsuarios',
  'get /amigos': 'listarAmigos',
  'get /solicitudes': 'listarSolicitudes',
  'post /solicitudes': 'enviarSolicitud',
  'patch /solicitudes/:id/aceptar': 'aceptarSolicitud',
  'delete /solicitudes/:id': 'eliminarSolicitudPendiente',
  'delete /amigos/:id': 'eliminarAmistad',
  'post /recetas-compartidas': 'compartirReceta',
  'get /recetas-compartidas': 'listarRecetasCompartidas',
  'delete /recetas-compartidas/:id': 'eliminarRecetaCompartida',
};

const fallo = new Error('BD caída');
const conCodigo = (code, constraint) => Object.assign(new Error(code), { code, constraint });

async function probar([clave, entrada, resultado, esperado]) {
  const funcion = servicios[servicioDe[clave]];
  funcion.mockReset();

  if (resultado instanceof Error) funcion.mockRejectedValue(resultado);
  else funcion.mockResolvedValue(resultado);

  const req = { usuario: { id: 7 }, params: {}, query: {}, ...entrada };
  const res = Object.fromEntries(['status', 'json', 'send'].map(metodo => [metodo, vi.fn().mockReturnThis()]));
  const next = vi.fn();

  await simulados.rutas.get(clave)(req, res, next);

  if (esperado === 'next') {
    expect(next, clave).toHaveBeenCalledWith(resultado);
  } else {
    expect(res.status.mock.calls[0]?.[0] ?? 200, `${clave} ${JSON.stringify(entrada)}`).toBe(esperado);
    expect(funcion.mock.calls.length > 0, clave).toBe(esperado !== 400);
  }
}

describe('Rutas sociales', () => {
  it('validan la entrada, delegan en el servicio y traducen sus resultados y errores', async () => {
    expect(simulados.globales).toEqual([simulados.autenticar]);

    const pasos = [
      ['get /usuarios', { query: { q: 'a' } }, [], 400],
      ['get /usuarios', { query: { q: ' ana ' } }, [], 200],
      ['get /usuarios', { query: { q: 'ana' } }, fallo, 'next'],
      ['get /amigos', {}, [], 200],
      ['get /amigos', {}, fallo, 'next'],
      ['get /solicitudes', {}, { recibidas: [], enviadas: [] }, 200],
      ['get /solicitudes', {}, fallo, 'next'],
      ['post /solicitudes', {}, null, 400],
      ['post /solicitudes', { body: { destinatario_id: 7 } }, null, 400],
      ['post /solicitudes', { body: { destinatario_id: 8 } }, { id: 1 }, 201],
      ['post /solicitudes', { body: { destinatario_id: 8 } }, conCodigo('23505', 'uq_amistades_pareja'), 409],
      ['post /solicitudes', { body: { destinatario_id: 8 } }, conCodigo('23503'), 404],
      ['post /solicitudes', { body: { destinatario_id: 8 } }, fallo, 'next'],
      ['post /recetas-compartidas', { body: { receptor_id: 8, receta_id: 0 } }, null, 400],
      ['post /recetas-compartidas', { body: { receptor_id: 7, receta_id: 3 } }, null, 400],
      ['post /recetas-compartidas', { body: { receptor_id: 8, receta_id: 3 } }, undefined, 403],
      ['post /recetas-compartidas', { body: { receptor_id: 8, receta_id: 3 } }, { id: 1 }, 201],
      ['post /recetas-compartidas', { body: { receptor_id: 8, receta_id: 3 } }, conCodigo('23503'), 404],
      ['post /recetas-compartidas', { body: { receptor_id: 8, receta_id: 3 } }, fallo, 'next'],
      ['get /recetas-compartidas', { query: { pagina: '0' } }, null, 400],
      ['get /recetas-compartidas', {}, { recibidas: [] }, 200],
      ['get /recetas-compartidas', { query: { pagina: '2' } }, fallo, 'next'],
    ];

    for (const clave of ['patch /solicitudes/:id/aceptar', 'delete /solicitudes/:id', 'delete /amigos/:id', 'delete /recetas-compartidas/:id']) {
      const exito = clave.startsWith('patch') ? 200 : 204;
      pasos.push(
        [clave, { params: { id: '0x' } }, null, 400],
        [clave, { params: { id: '4' } }, undefined, 404],
        [clave, { params: { id: '4' } }, { id: 4 }, exito],
        [clave, { params: { id: '4' } }, fallo, 'next'],
      );
    }

    for (const paso of pasos) {
      await probar(paso);
    }
  });
});
