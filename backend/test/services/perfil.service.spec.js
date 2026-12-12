import { describe, expect, it, vi } from 'vitest';
import { prepararCambiosPerfil } from '../../src/services/perfil.service.js';

describe('Preparación de cambios del perfil', () => {
  it('rechaza un cuerpo que no es un objeto de perfil', () => {
    for (const datos of [null, undefined, [], 'texto', 123]) {
      vi.clearAllMocks();

      expect(prepararCambiosPerfil(datos)).toEqual({
        error: 'Debes enviar un objeto JSON con los datos del perfil.',
      });
    }
  });

  it('rechaza un objeto sin campos', () => {
    expect(prepararCambiosPerfil({})).toEqual({
      error: 'Debes indicar al menos un campo para modificar.',
    });
  });

  it('rechaza campos no modificables', () => {
    for (const datos of [
      { id: 2 },
      { correo: 'otro@example.com' },
      { contrasena_hash: 'hash' },
      { version_sesion: 0 },
    ]) {
      vi.clearAllMocks();

      expect(prepararCambiosPerfil(datos)).toEqual({
        error:
          'Solo puedes modificar el nombre visible, el nombre de usuario y la foto.',
      });
    }
  });

  it('normaliza los nombres sin modificar el objeto original y permite modificar únicamente el nombre visible', () => {
    const datos = {
      nombre_visible: '  Joel Escobar  ',
      nombre_usuario: '  JOEL_Prueba  ',
    };

    expect(prepararCambiosPerfil(datos)).toEqual({
      cambios: {
        nombre_visible: 'Joel Escobar',
        nombre_usuario: 'joel_prueba',
      },
    });

    expect(datos).toEqual({
      nombre_visible: '  Joel Escobar  ',
      nombre_usuario: '  JOEL_Prueba  ',
    });

    vi.clearAllMocks();

    expect(prepararCambiosPerfil({
      nombre_visible: 'Joel',
    })).toEqual({
      cambios: { nombre_visible: 'Joel' },
    });
  });

  it('rechaza un nombre visible con longitud inválida', () => {
    for (const nombre_visible of ['', '   ', 'a'.repeat(101)]) {
      vi.clearAllMocks();

      expect(prepararCambiosPerfil({ nombre_visible })).toEqual({
        error: 'El nombre visible debe tener entre 1 y 100 caracteres.',
      });
    }
  });

  it('acepta un nombre visible de caracteres', () => {
    for (const longitud of [1, 100]) {
      vi.clearAllMocks();

      const nombre_visible = 'a'.repeat(longitud);

      expect(prepararCambiosPerfil({ nombre_visible })).toEqual({
        cambios: { nombre_visible },
      });
    }
  });

  it('rechaza un nombre visible que no sea texto', () => {
    expect(prepararCambiosPerfil({
      nombre_visible: 123,
    })).toEqual({
      error: 'El nombre visible debe ser un texto.',
    });
  });

  it('rechaza un nombre de usuario inválido', () => {
    for (const nombre_usuario of ['ab', 'a'.repeat(51), 'joel prueba', 'josé']) {
      vi.clearAllMocks();

      const resultado = prepararCambiosPerfil({ nombre_usuario });

      expect(resultado.error).toBe(
        'El nombre de usuario debe tener entre 3 y 50 caracteres: letras sin tildes, números, puntos, guiones o guiones bajos.'
      );
      expect(resultado).not.toHaveProperty('cambios');
    }
  });

  it('acepta un nombre de usuario de caracteres', () => {
    for (const longitud of [3, 50]) {
      vi.clearAllMocks();

      const nombre_usuario = 'a'.repeat(longitud);

      expect(prepararCambiosPerfil({ nombre_usuario })).toEqual({
        cambios: { nombre_usuario },
      });
    }
  });

  it('rechaza un nombre de usuario que no sea texto y permite eliminar la URL del avatar', () => {
    expect(prepararCambiosPerfil({
      nombre_usuario: null,
    })).toEqual({
      error: 'El nombre de usuario debe ser un texto.',
    });

    vi.clearAllMocks();

    expect(prepararCambiosPerfil({
      avatar_url: null,
    })).toEqual({
      cambios: { avatar_url: null },
    });
  });

  it('acepta una URL de avatar con http o https', () => {
    for (const url of [
      'http://example.com/avatar.png',
      'https://example.com/avatar.png',
    ]) {
      vi.clearAllMocks();

      expect(prepararCambiosPerfil({
        avatar_url: `  ${url}  `,
      })).toEqual({
        cambios: { avatar_url: url },
      });
    }
  });

  it('rechaza un protocolo o credenciales no permitidos', () => {
    for (const url of [
      'ftp://example.com/avatar.png',
      'https://usuario:clave@example.com/avatar.png',
    ]) {
      vi.clearAllMocks();

      expect(prepararCambiosPerfil({
        avatar_url: url,
      })).toEqual({
        error:
          'La URL de la foto debe usar http o https y no incluir credenciales.',
      });
    }
  });

  it('rechaza una URL mal formada', () => {
    expect(prepararCambiosPerfil({
      avatar_url: 'esto no es una URL',
    })).toEqual({
      error: 'Introduce una URL válida para la foto.',
    });
  });

  it('rechaza un avatar que no es texto o supera la longitud máxima', () => {
    for (const avatar_url of [123, 'a'.repeat(2049)]) {
      vi.clearAllMocks();

      expect(prepararCambiosPerfil({ avatar_url })).toEqual({
        error: 'La foto debe ser una URL de hasta 2048 caracteres.',
      });
    }
  });
});