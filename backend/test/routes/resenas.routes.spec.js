import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  listarResenas: vi.fn(),
  guardarResena: vi.fn(),
  eliminarResena: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => {
    const router = {};
    for (const metodo of ['get', 'post', 'delete']) {
      router[metodo] = (ruta, ...handlers) => {
        simulados.rutas.set(`${metodo} ${ruta}`, handlers.at(-1));
      };
    }
    return router;
  },
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: vi.fn(),
}));

vi.mock('../../src/services/resenas.service.js', () => ({
  listarResenas: simulados.listarResenas,
  guardarResena: simulados.guardarResena,
  eliminarResena: simulados.eliminarResena,
}));

await import('../../src/routes/resenas.routes.js');

let res;

const ejecutar = (clave, req) => simulados.rutas.get(clave)(req, res);

const preparar = () => {
  vi.resetAllMocks();
  res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
  };
};
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

describe('GET /recetas/:id/resenas', () => {
  it('usa página 1 y límite 10 por defecto, y limita el tamaño a 50, responde 400 con un id inválido y pasa el orden pedido al servicio y rechaza uno desconocido', async () => {
    {
      simulados.listarResenas.mockResolvedValue({ items: [] });

      await ejecutar('get /:id/resenas', { params: { id: '5' }, query: {} });
      await ejecutar('get /:id/resenas', { params: { id: '5' }, query: { limite: '500' } });

      const [id, pagina, limite] = [0, 1, 2];
      const llamadas = simulados.listarResenas.mock.calls;
      expect([llamadas[0][id], llamadas[0][pagina], llamadas[0][limite]]).toEqual([5, 1, 10]);
      expect([llamadas[1][id], llamadas[1][pagina], llamadas[1][limite]]).toEqual([5, 1, 50]);
    }

    reiniciar();

    await ejecutar('get /:id/resenas', { params: { id: 'abc' }, query: {} });

    expect(res.status).toHaveBeenCalledWith(400);

    reiniciar();

    simulados.listarResenas.mockResolvedValue({ items: [] });

    await ejecutar('get /:id/resenas', { params: { id: '5' }, query: { orden: 'valoradas' } });
    await ejecutar('get /:id/resenas', { params: { id: '5' }, query: { orden: 'azar' } });

    expect(simulados.listarResenas).toHaveBeenCalledTimes(1);
    expect(simulados.listarResenas.mock.calls[0][3]).toBe('valoradas');
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('POST /recetas/:id/resenas', () => {
  const peticion = (body) => ({ params: { id: '5' }, usuario: { id: 7 }, body });

  it('guarda la reseña del usuario autenticado con el comentario recortado', async () => {
    simulados.guardarResena.mockResolvedValue({ id: 1 });

    await ejecutar('post /:id/resenas', peticion({ puntuacion: 4, comentario: ' Muy rica ' }));

    expect(simulados.guardarResena).toHaveBeenCalledWith(5, 7, 4, 'Muy rica');
    expect(res.json).toHaveBeenCalledWith({ id: 1 });
  });

  it('rechaza la puntuación con 400', async () => {
    for (const puntuacion of [0, 6, 3.5]) {
      reiniciar();

      await ejecutar('post /:id/resenas', peticion({ puntuacion }));

      expect(res.status).toHaveBeenCalledWith(400);
      expect(simulados.guardarResena).not.toHaveBeenCalled();
    }
  });

  it('rechaza un id inválido, un comentario que no es texto o de más de 1000 caracteres con 400', async () => {
    await ejecutar('post /:id/resenas', { ...peticion({ puntuacion: 4 }), params: { id: 'abc' } });
    await ejecutar('post /:id/resenas', peticion({ puntuacion: 4, comentario: 123 }));
    await ejecutar('post /:id/resenas', peticion({ puntuacion: 4, comentario: 'a'.repeat(1001) }));

    expect(res.status).toHaveBeenCalledTimes(3);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.guardarResena).not.toHaveBeenCalled();
  });

  it('responde según el resultado del servicio: ->', async () => {
    for (const [resultado, codigo] of [
      ['no_existe', 404],
      ['propietario', 403],
    ]) {
      reiniciar();

      simulados.guardarResena.mockResolvedValue(resultado);

      await ejecutar('post /:id/resenas', peticion({ puntuacion: 4 }));

      expect(res.status).toHaveBeenCalledWith(codigo);
    }
  });
});

describe('DELETE /recetas/:id/resenas', () => {
  const peticion = { params: { id: '5' }, usuario: { id: 7 } };

  it('responde 204 si borra la reseña del usuario, responde 400 con un id inválido y responde 404 si el usuario no tiene reseña en la receta', async () => {
    simulados.eliminarResena.mockResolvedValue(true);

    await ejecutar('delete /:id/resenas', peticion);

    expect(simulados.eliminarResena).toHaveBeenCalledWith(5, 7);
    expect(res.status).toHaveBeenCalledWith(204);

    reiniciar();

    await ejecutar('delete /:id/resenas', { ...peticion, params: { id: 'abc' } });

    expect(res.status).toHaveBeenCalledWith(400);

    reiniciar();

    simulados.eliminarResena.mockResolvedValue(false);

    await ejecutar('delete /:id/resenas', peticion);

    expect(res.status).toHaveBeenCalledWith(404);
  });
});