import { describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  autenticar: vi.fn(),
  crear: vi.fn(),
  verificar: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => ({
    post: (ruta, ...handlers) => simulados.rutas.set(ruta, handlers),
  }),
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: simulados.autenticar,
}));

vi.mock('../../src/services/tokens.service.js', () => ({
  crearTokenAcceso: simulados.crear,
  verificarTokenAcceso: simulados.verificar,
  duracionTokenSegundos: 900,
}));

await import('../../src/routes/sesion.routes.js');

describe('Renovación de la sesión', () => {
  it('emite un token nuevo con la misma versión de sesión y envía los fallos a next', () => {
    const [autenticar, renovar] = simulados.rutas.get('/renovar');
    const usuario = { id: 7, nombre_usuario: 'ana' };
    const req = { usuario, auth: { versionSesion: 4 } };
    const res = { json: vi.fn() };
    const next = vi.fn();

    expect(autenticar).toBe(simulados.autenticar);

    simulados.crear.mockReturnValue('token-nuevo');
    simulados.verificar.mockReturnValue({ exp: 1_900_000_000 });
    renovar(req, res, next);

    expect(simulados.crear).toHaveBeenCalledWith(7, 4);
    expect(simulados.verificar).toHaveBeenCalledWith('token-nuevo');
    expect(res.json).toHaveBeenCalledWith({
      message: 'Sesión renovada correctamente.',
      token: 'token-nuevo',
      token_type: 'Bearer',
      expires_in: 900,
      expires_at: new Date(1_900_000_000_000).toISOString(),
      usuario,
    });

    const error = new Error('Clave no configurada');
    simulados.crear.mockImplementation(() => { throw error; });
    renovar(req, res, next);

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.json).toHaveBeenCalledOnce();
  });
});
