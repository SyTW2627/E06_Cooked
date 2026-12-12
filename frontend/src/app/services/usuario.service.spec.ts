import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UsuarioService } from '../../app/services/usuario.service';
import { PerfilRespuesta } from '../../app/models/usuario';
import { EstadisticasPerfilRespuesta } from '../../app/models/estadisticas';

describe('UsuarioService', () => {
  let servicio: UsuarioService;
  let http: HttpTestingController;

  const perfil: PerfilRespuesta = {
    usuario: {
      id: 1,
      correo: 'prueba@example.com',
      nombre_usuario: 'usuario_prueba',
      nombre_visible: 'Usuario de prueba',
      avatar_url: null,
      creado_en: '2026-11-01T10:00:00.000Z',
      actualizado_en: '2026-11-01T10:00:00.000Z',
    },
  };

  const preparar = () => {
    localStorage.setItem('token', 'token-de-prueba');

    TestBed.configureTestingModule({
      providers: [
        UsuarioService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    servicio = TestBed.inject(UsuarioService);
    http = TestBed.inject(HttpTestingController);
  };
  beforeEach(preparar);

  const limpiar = () => {
    try {
      http.verify();
    } finally {
      localStorage.removeItem('token');
    }
  };
  afterEach(limpiar);

  function reiniciar() {
    limpiar();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  it('consulta el perfil enviando el token de la sesión, envía los cambios del perfil mediante PATCH autenticado, envía la contraseña actual y la nueva mediante PATCH autenticado y envía el avatar como FormData con autenticación', () => {
    {
      let resultado: PerfilRespuesta | undefined;

      servicio.obtenerMiPerfil().subscribe(respuesta => {
        resultado = respuesta;
      });

      const peticion = http.expectOne('/api/usuario/me');

      expect(peticion.request.method).toBe('GET');
      expect(peticion.request.headers.get('Authorization'))
        .toBe('Bearer token-de-prueba');

      peticion.flush(perfil);

      expect(resultado).toEqual(perfil);
    }

    reiniciar();

    {
      const cambios = {
        nombre_visible: 'Nombre actualizado',
      };

      const perfilActualizado: PerfilRespuesta = {
        usuario: {
          ...perfil.usuario,
          ...cambios,
        },
      };

      let resultado: PerfilRespuesta | undefined;

      servicio.actualizarMiPerfil(cambios).subscribe(respuesta => {
        resultado = respuesta;
      });

      const peticion = http.expectOne('/api/usuario/me');

      expect(peticion.request.method).toBe('PATCH');
      expect(peticion.request.body).toEqual(cambios);
      expect(peticion.request.headers.get('Authorization'))
        .toBe('Bearer token-de-prueba');

      peticion.flush(perfilActualizado);

      expect(resultado).toEqual(perfilActualizado);
    }

    reiniciar();

    {
      const datos = {
        contrasena_actual: 'ClaveActual1',
        contrasena_nueva: 'ClaveNueva2',
      };

      let mensaje: string | undefined;

      servicio.cambiarContrasena(datos).subscribe(respuesta => {
        mensaje = respuesta.message;
      });

      const peticion = http.expectOne('/api/usuario/me/contrasena');

      expect(peticion.request.method).toBe('PATCH');
      expect(peticion.request.body).toEqual(datos);
      expect(peticion.request.headers.get('Authorization'))
        .toBe('Bearer token-de-prueba');

      peticion.flush({
        message: 'Contraseña actualizada',
      });

      expect(mensaje).toBe('Contraseña actualizada');
    }

    reiniciar();

    {
      const archivo = new File(
        ['contenido-de-prueba'],
        'avatar.png',
        { type: 'image/png' }
      );

      let resultado: PerfilRespuesta | undefined;

      servicio.subirAvatar(archivo).subscribe(respuesta => {
        resultado = respuesta;
      });

      const peticion = http.expectOne('/api/usuario/me/avatar');

      expect(peticion.request.method).toBe('POST');
      expect(peticion.request.headers.get('Authorization'))
        .toBe('Bearer token-de-prueba');
      expect(peticion.request.body).toBeInstanceOf(FormData);

      const formulario = peticion.request.body as FormData;

      expect(formulario.get('avatar')).toBe(archivo);

      // El navegador debe establecer el Content-Type y su boundary.
      expect(peticion.request.headers.has('Content-Type')).toBe(false);

      peticion.flush(perfil);

      expect(resultado).toEqual(perfil);
    }
  }, 15_000);

  it('consulta las estadísticas con autenticación y propaga el error cuando la API rechaza la autenticación', () => {
    {
      const estadisticas: EstadisticasPerfilRespuesta = {
        estadisticas: {
          recetas_publicadas: 2,
          amigos: 3,
          resenas_publicadas: 4,
        },
      };

      let resultado: EstadisticasPerfilRespuesta | undefined;

      servicio.obtenerMisEstadisticas().subscribe(respuesta => {
        resultado = respuesta;
      });

      const peticion = http.expectOne('/api/usuario/me/estadisticas');

      expect(peticion.request.method).toBe('GET');
      expect(peticion.request.headers.get('Authorization'))
        .toBe('Bearer token-de-prueba');

      peticion.flush(estadisticas);

      expect(resultado).toEqual(estadisticas);
    }

    reiniciar();

    {
      let estadoError: number | undefined;

      servicio.obtenerMiPerfil().subscribe({
        error: error => {
          estadoError = error.status;
        },
      });

      const peticion = http.expectOne('/api/usuario/me');

      peticion.flush(
        { error: 'Sesión no válida o caducada' },
        { status: 401, statusText: 'Unauthorized' }
      );

      expect(estadoError).toBe(401);
    }
  }, 15_000);
});