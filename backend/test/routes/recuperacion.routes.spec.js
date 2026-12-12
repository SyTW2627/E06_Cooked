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

  const preparar = () => {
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
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
  }

  async function recuperar() {
    await simulados.rutasPost.get('/recuperar-password')(req, res, next);
  }

  function simularUsuarioExistente() {
    simulados.query.mockResolvedValueOnce({
      rows: [{ id: 5, correo: 'prueba@example.com' }],
    });
  }

  it('crea un token, guarda solo su hash y envía el enlace por correo y responde igual si el correo no existe y no envía nada', async () => {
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

    reiniciar();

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

  it('rechaza un correo ausente o de tipo incorrecto', async () => {
    for (const datos of [
      {},
      { correo: 123 },
      { correo: null },
    ]) {
      reiniciar();

      req.body = datos;

      await recuperar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(simulados.query).not.toHaveBeenCalled();
      expect(simulados.enviarCorreo).not.toHaveBeenCalled();
    }
  });

  it('rechaza un correo con formato inválido', async () => {
    for (const correo of [
      'correo-invalido',
      `${'a'.repeat(250)}@example.com`,
    ]) {
      reiniciar();

      req.body.correo = correo;

      await recuperar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Introduce un correo válido.' });
      expect(simulados.query).not.toHaveBeenCalled();
      expect(simulados.enviarCorreo).not.toHaveBeenCalled();
    }
  });

  it('responde 200 aunque falle el envío del correo y registra el error, envía un fallo al buscar el usuario al gestor de errores y no envía el correo si falla al guardar el token', async () => {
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

    reiniciar();

    {
      const error = new Error('Base de datos no disponible');
      simulados.query.mockRejectedValue(error);

      await recuperar();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(simulados.enviarCorreo).not.toHaveBeenCalled();
    }

    reiniciar();

    {
      const error = new Error('Fallo en el INSERT');
      simularUsuarioExistente();
      simulados.query
        .mockResolvedValueOnce({ rows: [] }) // DELETE
        .mockRejectedValueOnce(error);       // INSERT

      await recuperar();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(simulados.enviarCorreo).not.toHaveBeenCalled();
    }
  });
});

describe('Restablecer contraseña', () => {
  const TOKEN = 'ab12'.repeat(16);
  const HASH_TOKEN = createHash('sha256').update(TOKEN).digest('hex');
  const MENSAJE_INVALIDO = 'El enlace no es válido o ha caducado.';

  let req;
  let res;
  let next;
  let cliente;

  function simularConsultas(filasToken = [{ id: 9, usuario_id: 5 }]) {
    cliente.query.mockImplementation(async (consulta) => {
      if (consulta.includes('SELECT')) {
        return { rows: filasToken };
      }
      return { rows: [] };
    });
  }

  const prepararPrueba = () => {
    vi.resetAllMocks();

    cliente = { query: vi.fn(), release: vi.fn() };
    simulados.connect.mockResolvedValue(cliente);
    simulados.hash.mockResolvedValue('hash-nuevo');
    simularConsultas();

    req = { body: { token: TOKEN, contrasena_nueva: 'nueva123' } };

    res = {
      set: vi.fn().mockReturnThis(),
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };

    next = vi.fn();
  };
  beforeEach(prepararPrueba);

  function reiniciar() {
    vi.clearAllMocks();
    prepararPrueba();
  }

  async function restablecer() {
    await simulados.rutasPost.get('/restablecer-password')(req, res, next);
  }

  it('cambia la contraseña, invalida el enlace y cierra las sesiones y busca el token por su hash y nunca por el token en claro', async () => {
    await restablecer();

    const consultas = cliente.query.mock.calls.map(([consulta]) => consulta);

    expect(consultas).toHaveLength(6);
    expect(consultas[0]).toBe('BEGIN');
    expect(consultas[1]).toContain('FROM public.tokens_recuperacion');
    expect(consultas[1]).toContain('FOR UPDATE');
    expect(consultas[2]).toContain('UPDATE public.usuarios');
    expect(consultas[2]).toContain('version_sesion = version_sesion + 1');
    expect(consultas[3]).toContain('SET usado_en = now()');
    expect(consultas[4]).toContain('DELETE FROM public.tokens_recuperacion');
    expect(consultas[5]).toBe('COMMIT');

    expect(cliente.query.mock.calls[1][1]).toEqual([HASH_TOKEN]);
    expect(cliente.query.mock.calls[2][1]).toEqual(['hash-nuevo', 5]);
    expect(cliente.query.mock.calls[3][1]).toEqual([9]);
    expect(cliente.query.mock.calls[4][1]).toEqual([5]);

    expect(simulados.hash).toHaveBeenCalledExactlyOnceWith('nueva123', { type: 2 });

    expect(res.set).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Contraseña actualizada correctamente. Inicia sesión.',
    });
    expect(cliente.release).toHaveBeenCalledOnce();
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    await restablecer();

    const parametros = cliente.query.mock.calls.flatMap(([, valores]) => valores ?? []);

    expect(parametros).toContain(HASH_TOKEN);
    expect(parametros).not.toContain(TOKEN);
  });

  it('rechaza datos ausentes o de tipo incorrecto', async () => {
    for (const datos of [
      {},
      { token: TOKEN },
      { contrasena_nueva: 'nueva123' },
      { token: 123, contrasena_nueva: 'nueva123' },
      { token: TOKEN, contrasena_nueva: null },
    ]) {
      reiniciar();

      req.body = datos;

      await restablecer();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'El token y la nueva contraseña son obligatorios.',
      });
      expect(simulados.connect).not.toHaveBeenCalled();
    }
  });

  it('rechaza un token con formato inválido', async () => {
    for (const token of [
      'corto',
      'z'.repeat(64),
      'A'.repeat(64),
      'a'.repeat(65),
    ]) {
      reiniciar();

      req.body.token = token;

      await restablecer();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: MENSAJE_INVALIDO });
      expect(simulados.connect).not.toHaveBeenCalled();
    }
  });

  it('rechaza una contraseña de longitud no permitida', async () => {
    for (const contrasena of [
      'abcd',
      'a'.repeat(19),
      '😀'.repeat(4),
      '😀'.repeat(19),
    ]) {
      reiniciar();

      req.body.contrasena_nueva = contrasena;

      await restablecer();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'La nueva contraseña debe tener entre 5 y 18 caracteres.',
      });
      expect(simulados.connect).not.toHaveBeenCalled();
      expect(simulados.hash).not.toHaveBeenCalled();
    }
  });

  it('acepta una contraseña en los límites de longitud', async () => {
    for (const contrasena of [
      'a'.repeat(5),
      'a'.repeat(18),
      '😀'.repeat(5),
      '😀'.repeat(18),
    ]) {
      reiniciar();

      req.body.contrasena_nueva = contrasena;

      await restablecer();

      expect(res.status).toHaveBeenCalledWith(200);
      expect(simulados.hash).toHaveBeenCalledWith(contrasena, { type: 2 });
    }
  });

  it('responde 400 y hace rollback si el token no existe, ya se usó o ha caducado, hace rollback y envía el error al gestor si falla la actualización y envía el error original aunque falle también el rollback', async () => {
    simularConsultas([]);

    await restablecer();

    const consultas = cliente.query.mock.calls.map(([consulta]) => consulta);

    expect(consultas).toContain('ROLLBACK');
    expect(consultas).not.toContain('COMMIT');
    expect(simulados.hash).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: MENSAJE_INVALIDO });
    expect(cliente.release).toHaveBeenCalledOnce();
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    {
      const error = new Error('Fallo en el UPDATE');
      cliente.query.mockImplementation(async (consulta) => {
        if (consulta.includes('SELECT')) return { rows: [{ id: 9, usuario_id: 5 }] };
        if (consulta.includes('UPDATE public.usuarios')) throw error;
        return { rows: [] };
      });

      await restablecer();

      expect(cliente.query).toHaveBeenLastCalledWith('ROLLBACK');
      expect(cliente.query).not.toHaveBeenCalledWith('COMMIT');
      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(cliente.release).toHaveBeenCalledOnce();
    }

    reiniciar();

    {
      const error = new Error('Fallo al hashear');
      simulados.hash.mockRejectedValue(error);
      cliente.query.mockImplementation(async (consulta) => {
        if (consulta.includes('SELECT')) return { rows: [{ id: 9, usuario_id: 5 }] };
        if (consulta === 'ROLLBACK') throw new Error('Conexión perdida');
        return { rows: [] };
      });

      await restablecer();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(cliente.release).toHaveBeenCalledOnce();
    }
  });
});