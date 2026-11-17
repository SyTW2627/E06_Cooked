import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutasPost: new Map(),
  query: vi.fn(),
  connect: vi.fn(),
  hash: vi.fn(),
  enviarCorreo: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => ({
    post: (ruta, ...handlers) => {
      simulados.rutasPost.set(ruta, handlers.at(-1));
    },
  }),
}));

vi.mock('../../src/db.js', () => ({
  pool: { query: simulados.query, connect: simulados.connect },
}));

vi.mock('argon2', () => ({
  default: {
    hash: simulados.hash,
    argon2id: 2,
  },
}));

vi.mock('../../src/services/correo.service.js', () => ({
  enviarCorreoRecuperacion: simulados.enviarCorreo,
}));

await import('../../src/routes/recuperacion.routes.js');

const RESPUESTA_GENERICA = {
  message:
    'Si existe una cuenta con ese correo, te hemos enviado un enlace para restablecer tu contraseña.',
};

describe('Recuperar contraseña', () => {
  let req;
  let res;
  let next;

  beforeEach(() => {
    vi.resetAllMocks();
    process.env.FRONTEND_URL = 'http://localhost:4200';

    simulados.query.mockResolvedValue({ rows: [] });
    simulados.enviarCorreo.mockResolvedValue(undefined);

    req = { body: { correo: '  PRUEBA@example.com  ' } };

    res = {
      set: vi.fn().mockReturnThis(),
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };

    next = vi.fn();
  });

  async function recuperar() {
    await simulados.rutasPost.get('/recuperar-password')(req, res, next);
  }

  function simularUsuarioExistente() {
    simulados.query.mockResolvedValueOnce({
      rows: [{ id: 5, correo: 'prueba@example.com' }],
    });
  }

  it('crea un token, guarda solo su hash y envía el enlace por correo', async () => {
    simularUsuarioExistente();

    await recuperar();

    expect(simulados.query).toHaveBeenCalledTimes(3);

    // 1) búsqueda del usuario con el correo normalizado
    expect(simulados.query.mock.calls[0][1]).toEqual(['prueba@example.com']);

    // 2) borrado de enlaces anteriores sin usar
    expect(simulados.query.mock.calls[1][0]).toContain('DELETE FROM public.tokens_recuperacion');
    expect(simulados.query.mock.calls[1][1]).toEqual([5]);

    // 3) inserción del nuevo token
    const [consultaInsert, parametrosInsert] = simulados.query.mock.calls[2];
    expect(consultaInsert).toContain('INSERT INTO public.tokens_recuperacion');
    expect(parametrosInsert).toEqual([5, expect.stringMatching(/^[a-f0-9]{64}$/), 30]);

    // El correo lleva el token en claro en el enlace...
    expect(simulados.enviarCorreo).toHaveBeenCalledExactlyOnceWith(
      'prueba@example.com',
      expect.stringMatching(
        /^http:\/\/localhost:4200\/restablecer-password\?token=[a-f0-9]{64}$/
      )
    );

    // ...pero en la base de datos solo se guarda su hash SHA-256.
    const enlace = simulados.enviarCorreo.mock.calls[0][1];
    const token = new URL(enlace).searchParams.get('token');
    const hashGuardado = parametrosInsert[1];

    expect(hashGuardado).not.toBe(token);
    expect(hashGuardado).toBe(createHash('sha256').update(token).digest('hex'));

    expect(res.set).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(RESPUESTA_GENERICA);
    expect(next).not.toHaveBeenCalled();
  });

  it('responde igual si el correo no existe y no envía nada', async () => {
    await recuperar();

    expect(simulados.query).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      ['prueba@example.com']
    );
    expect(simulados.enviarCorreo).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(RESPUESTA_GENERICA);
    expect(next).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { correo: 123 },
    { correo: null },
  ])('rechaza un correo ausente o de tipo incorrecto: %j', async (datos) => {
    req.body = datos;

    await recuperar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.query).not.toHaveBeenCalled();
    expect(simulados.enviarCorreo).not.toHaveBeenCalled();
  });

  it.each([
    'correo-invalido',
    `${'a'.repeat(250)}@example.com`,
  ])('rechaza un correo con formato inválido', async (correo) => {
    req.body.correo = correo;

    await recuperar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Introduce un correo válido.' });
    expect(simulados.query).not.toHaveBeenCalled();
    expect(simulados.enviarCorreo).not.toHaveBeenCalled();
  });

  it('responde 200 aunque falle el envío del correo y registra el error', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
    const errorCorreo = new Error('SMTP caído');
    simularUsuarioExistente();
    simulados.enviarCorreo.mockRejectedValue(errorCorreo);

    await recuperar();

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(RESPUESTA_GENERICA);
    expect(next).not.toHaveBeenCalled();

    await vi.waitFor(() =>
      expect(consola).toHaveBeenCalledWith(
        'Error enviando el correo de recuperación:',
        errorCorreo
      )
    );

    consola.mockRestore();
  });

  it('envía un fallo al buscar el usuario al gestor de errores', async () => {
    const error = new Error('Base de datos no disponible');
    simulados.query.mockRejectedValue(error);

    await recuperar();

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(simulados.enviarCorreo).not.toHaveBeenCalled();
  });

  it('no envía el correo si falla al guardar el token', async () => {
    const error = new Error('Fallo en el INSERT');
    simularUsuarioExistente();
    simulados.query
      .mockResolvedValueOnce({ rows: [] }) // DELETE
      .mockRejectedValueOnce(error);       // INSERT

    await recuperar();

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(simulados.enviarCorreo).not.toHaveBeenCalled();
  });
});