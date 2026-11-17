import { describe, expect, it } from 'vitest';
import { prepararCambiosPerfil } from '../../src/services/perfil.service.js';

describe('Preparación de cambios del perfil', () => {
  it.each([null, undefined, [], 'texto', 123])(
    'rechaza un cuerpo que no es un objeto de perfil: %j',
    (datos) => {
      expect(prepararCambiosPerfil(datos)).toEqual({
        error: 'Debes enviar un objeto JSON con los datos del perfil.',
      });
    }
  );

  it('rechaza un objeto sin campos', () => {
    expect(prepararCambiosPerfil({})).toEqual({
      error: 'Debes indicar al menos un campo para modificar.',
    });
  });

  it.each([
    { id: 2 },
    { correo: 'otro@example.com' },
    { contrasena_hash: 'hash' },
    { version_sesion: 0 },
  ])('rechaza campos no modificables: %j', (datos) => {
    expect(prepararCambiosPerfil(datos)).toEqual({
      error:
        'Solo puedes modificar el nombre visible, el nombre de usuario y la foto.',
    });
  });

  it('normaliza los nombres sin modificar el objeto original', () => {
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
  });

  it('permite modificar únicamente el nombre visible', () => {
    expect(prepararCambiosPerfil({
      nombre_visible: 'Joel',
    })).toEqual({
      cambios: { nombre_visible: 'Joel' },
    });
  });

  it.each(['', '   ', 'a'.repeat(101)])(
    'rechaza un nombre visible con longitud inválida: %j',
    (nombre_visible) => {
      expect(prepararCambiosPerfil({ nombre_visible })).toEqual({
        error: 'El nombre visible debe tener entre 1 y 100 caracteres.',
      });
    }
  );

  it.each([1, 100])(
    'acepta un nombre visible de %i caracteres',
    (longitud) => {
      const nombre_visible = 'a'.repeat(longitud);

      expect(prepararCambiosPerfil({ nombre_visible })).toEqual({
        cambios: { nombre_visible },
      });
    }
  );

  it('rechaza un nombre visible que no sea texto', () => {
    expect(prepararCambiosPerfil({
      nombre_visible: 123,
    })).toEqual({
      error: 'El nombre visible debe ser un texto.',
    });
  });

  it.each(['ab', 'a'.repeat(51), 'joel prueba', 'josé'])(
    'rechaza un nombre de usuario inválido: %j',
    (nombre_usuario) => {
      const resultado = prepararCambiosPerfil({ nombre_usuario });

      expect(resultado.error).toBe(
        'El nombre de usuario debe tener entre 3 y 50 caracteres: letras sin tildes, números, puntos, guiones o guiones bajos.'
      );
      expect(resultado).not.toHaveProperty('cambios');
    }
  );

  it.each([3, 50])(
    'acepta un nombre de usuario de %i caracteres',
    (longitud) => {
      const nombre_usuario = 'a'.repeat(longitud);

      expect(prepararCambiosPerfil({ nombre_usuario })).toEqual({
        cambios: { nombre_usuario },
      });
    }
  );

  it('rechaza un nombre de usuario que no sea texto', () => {
    expect(prepararCambiosPerfil({
      nombre_usuario: null,
    })).toEqual({
      error: 'El nombre de usuario debe ser un texto.',
    });
  });

  it('permite eliminar la URL del avatar', () => {
    expect(prepararCambiosPerfil({
      avatar_url: null,
    })).toEqual({
      cambios: { avatar_url: null },
    });
  });

  it.each([
    'http://example.com/avatar.png',
    'https://example.com/avatar.png',
  ])('acepta una URL de avatar con http o https: %s', (url) => {
    expect(prepararCambiosPerfil({
      avatar_url: `  ${url}  `,
    })).toEqual({
      cambios: { avatar_url: url },
    });
  });

  it.each([
    'ftp://example.com/avatar.png',
    'https://usuario:clave@example.com/avatar.png',
  ])('rechaza un protocolo o credenciales no permitidos: %s', (url) => {
    expect(prepararCambiosPerfil({
      avatar_url: url,
    })).toEqual({
      error:
        'La URL de la foto debe usar http o https y no incluir credenciales.',
    });
  });

  it('rechaza una URL mal formada', () => {
    expect(prepararCambiosPerfil({
      avatar_url: 'esto no es una URL',
    })).toEqual({
      error: 'Introduce una URL válida para la foto.',
    });
  });

  it.each([123, 'a'.repeat(2049)])(
    'rechaza un avatar que no es texto o supera la longitud máxima',
    (avatar_url) => {
      expect(prepararCambiosPerfil({ avatar_url })).toEqual({
        error: 'La foto debe ser una URL de hasta 2048 caracteres.',
      });
    }
  );
});