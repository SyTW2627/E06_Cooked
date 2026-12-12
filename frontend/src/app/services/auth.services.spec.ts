import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../app/services/auth.service';
import { LoginRespuesta, Usuario } from '../../app/models/auth';
import { vi } from 'vitest';
import { computed } from '@angular/core';
import { Observable } from 'rxjs';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';

describe('AuthService: estado de la sesión', () => {
  let http: HttpTestingController;
  const usuarioPrueba: Usuario = {
    id: 1,
    correo: 'prueba@example.com',
    nombre_usuario: 'usuario_prueba',
    nombre_visible: 'Usuario de prueba',
  };
  const preparar = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('token_expira');
    localStorage.removeItem('usuario');

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpTestingController);
  };
  beforeEach(preparar);

  const limpiar = () => {
    try {
      http.verify();
    } finally {
      vi.restoreAllMocks();
      localStorage.removeItem('token');
      localStorage.removeItem('token_expira');
      localStorage.removeItem('usuario');
    }
  };
  afterEach(limpiar);

  function reiniciar() {
    limpiar();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  it('considera inactiva una sesión caducada, considera inactiva una sesión sin token, considera activa una sesión con token y fecha futura, considera inactiva una sesión con caducidad inválida y elimina los datos y desactiva la sesión al cerrarla', () => {
    {
      // Preparar una sesión cuya fecha de caducidad ya pasó.
      localStorage.setItem('token', 'token-de-prueba');
      localStorage.setItem(
        'token_expira',
        String(Date.now() - 60_000)
      );


      const servicio = TestBed.inject(AuthService);

      expect(servicio.sesionActiva()).toBe(false);
    }

    reiniciar();

    {
      localStorage.setItem(
        'token_expira',
        String(Date.now() + 60_000)
      );

      const servicio = TestBed.inject(AuthService);

      expect(servicio.sesionActiva()).toBe(false);
    }

    reiniciar();

    {
      localStorage.setItem('token', 'token-de-prueba');
      localStorage.setItem(
        'token_expira',
        String(Date.now() + 60_000)
      );

      const servicio = TestBed.inject(AuthService);

      expect(servicio.sesionActiva()).toBe(true);
    }

    reiniciar();

    {
      localStorage.setItem('token', 'token-de-prueba');
      localStorage.setItem('token_expira', 'fecha-invalida');

      const servicio = TestBed.inject(AuthService);

      expect(servicio.sesionActiva()).toBe(false);
    }

    reiniciar();

    {
      localStorage.setItem('token', 'token-de-prueba');
      localStorage.setItem(
        'token_expira',
        String(Date.now() + 60_000)
      );
      localStorage.setItem('usuario', JSON.stringify({ id: 1 }));

      const servicio = TestBed.inject(AuthService);

      expect(servicio.sesionActiva()).toBe(true);

      servicio.logout();

      expect(servicio.sesionActiva()).toBe(false);
      expect(localStorage.getItem('token')).toBeNull();
      expect(localStorage.getItem('token_expira')).toBeNull();
      expect(localStorage.getItem('usuario')).toBeNull();
    }
  }, 15_000);

  it('envía las credenciales y guarda la sesión tras un login correcto, no crea una sesión cuando el login devuelve un error, devuelve null cuando no hay un usuario guardado y devuelve null cuando el usuario guardado contiene JSON inválido', () => {
    {
      const ahora = 1_800_000_000_000;
      vi.spyOn(Date, 'now').mockReturnValue(ahora);

      const servicio = TestBed.inject(AuthService);

      const respuesta: LoginRespuesta = {
        message: 'Inicio de sesión correcto',
        token: 'token-de-prueba',
        token_type: 'Bearer',
        expires_in: 900,
        usuario: usuarioPrueba,
      };

      let respuestaRecibida: LoginRespuesta | undefined;

      servicio.login('prueba@example.com', 'ClavePrueba1')
        .subscribe(resultado => {
          respuestaRecibida = resultado;
        });

      const peticion = http.expectOne('/api/auth/login');

      expect(peticion.request.method).toBe('POST');
      expect(peticion.request.body).toEqual({
        correo: 'prueba@example.com',
        contrasena: 'ClavePrueba1',
      });

      peticion.flush(respuesta);

      expect(respuestaRecibida).toEqual(respuesta);
      expect(localStorage.getItem('token')).toBe('token-de-prueba');
      expect(localStorage.getItem('token_expira'))
        .toBe(String(ahora + 900 * 1000));
      expect(servicio.usuarioActual()).toEqual(usuarioPrueba);
      expect(servicio.sesionActiva()).toBe(true);
    }

    reiniciar();

    {
      const servicio = TestBed.inject(AuthService);
      let estadoError: number | undefined;

      servicio.login('prueba@example.com', 'ClaveIncorrecta')
        .subscribe({
          next: () => {
            throw new Error('El login no debería haber tenido éxito');
          },
          error: error => {
            estadoError = error.status;
          },
        });

      const peticion = http.expectOne('/api/auth/login');

      peticion.flush(
        { error: 'Credenciales incorrectas' },
        { status: 401, statusText: 'Unauthorized' }
      );

      expect(estadoError).toBe(401);
      expect(servicio.sesionActiva()).toBe(false);
      expect(localStorage.getItem('token')).toBeNull();
      expect(localStorage.getItem('token_expira')).toBeNull();
      expect(localStorage.getItem('usuario')).toBeNull();
    }

    reiniciar();

    {
      const servicio = TestBed.inject(AuthService);

      expect(servicio.usuarioActual()).toBeNull();
    }

    reiniciar();

    {
      localStorage.setItem('usuario', '{json-invalido');

      const servicio = TestBed.inject(AuthService);

      expect(servicio.usuarioActual()).toBeNull();
    }
  }, 15_000);

  it('envía los datos de registro y devuelve el usuario creado, propaga el error cuando la API rechaza el registro y sincroniza reactivamente el usuario, actualiza el avatar y limpia la sesión', () => {
    {
      const servicio = TestBed.inject(AuthService);

      const datos = {
        correo: 'prueba@example.com',
        nombre_usuario: 'usuario_prueba',
        nombre_visible: 'Usuario de prueba',
        contrasena: 'ClavePrueba1',
      };

      const respuesta = {
        message: 'Cuenta creada',
        usuario: usuarioPrueba,
      };

      let resultadoRecibido: typeof respuesta | undefined;

      servicio.register(datos).subscribe(resultado => {
        resultadoRecibido = resultado;
      });

      const peticion = http.expectOne('/api/auth/register');

      expect(peticion.request.method).toBe('POST');
      expect(peticion.request.body).toEqual(datos);

      peticion.flush(respuesta);

      expect(resultadoRecibido).toEqual(respuesta);


      expect(servicio.sesionActiva()).toBe(false);
      expect(localStorage.getItem('token')).toBeNull();
      expect(localStorage.getItem('usuario')).toBeNull();
    }

    reiniciar();

    {
      const servicio = TestBed.inject(AuthService);
      let errorRecibido:
        { status: number; error: { error: string } } | undefined;

      servicio.register({
        correo: 'prueba@example.com',
        nombre_usuario: 'usuario_prueba',
        nombre_visible: 'Usuario de prueba',
        contrasena: 'ClavePrueba1',
      }).subscribe({
        error: error => {
          errorRecibido = error;
        },
      });

      const peticion = http.expectOne('/api/auth/register');

      peticion.flush(
        { error: 'El correo ya está registrado.' },
        { status: 409, statusText: 'Conflict' }
      );

      expect(errorRecibido?.status).toBe(409);
      expect(errorRecibido?.error.error)
        .toBe('El correo ya está registrado.');
      expect(servicio.sesionActiva()).toBe(false);
      expect(localStorage.getItem('token')).toBeNull();
    }

    reiniciar();

    {
      localStorage.setItem('token', 'token-de-prueba');
      localStorage.setItem(
        'token_expira',
        String(Date.now() + 60_000)
      );
      localStorage.setItem('usuario', JSON.stringify(usuarioPrueba));

      const servicio = TestBed.inject(AuthService);
      const usuario = computed(() => servicio.usuarioActual());


      expect(servicio.sesionActiva()).toBe(true);
      expect(usuario()).toEqual(usuarioPrueba);


      const usuarioActualizado: Usuario = {
        ...usuarioPrueba,
        avatar_url: '/api/usuario/1/avatar?v=123456',
      };

      servicio.actualizarUsuario(usuarioActualizado);

      expect(usuario()).toEqual(usuarioActualizado);
      expect(JSON.parse(localStorage.getItem('usuario')!))
        .toEqual(usuarioActualizado);


      localStorage.setItem('usuario', JSON.stringify(usuarioPrueba));

      servicio.sincronizarSesion();

      expect(usuario()).toEqual(usuarioPrueba);


      servicio.logout();

      expect(usuario()).toBeNull();
      expect(servicio.sesionActiva()).toBe(false);
      expect(localStorage.getItem('usuario')).toBeNull();
    }
  }, 15_000);
  describe('recuperación, Google y renovación de la sesión', () => {
    it('envía las peticiones de cuenta, guarda o rechaza las sesiones recibidas y calcula el tiempo restante', () => {
      vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
      const servicio = TestBed.inject(AuthService);
      const futuro = (segundos: number) => new Date(Date.now() + segundos * 1000).toISOString();
      const sesion = (token: string, extra: object = {}) => ({ token, expires_in: 900, usuario: usuarioPrueba, ...extra }) as LoginRespuesta;

      function enviar<T>(llamada: Observable<T>, url: string, cuerpo: unknown, respuesta: object) {
        const resultado: { valor?: T; error?: string } = {};
        llamada.subscribe({ next: valor => (resultado.valor = valor), error: (error: Error) => (resultado.error = error.message) });
        const peticion = http.expectOne(`/api/auth/${url}`);
        expect([peticion.request.method, peticion.request.body]).toEqual(['POST', cuerpo]);
        peticion.flush(respuesta);
        return { ...resultado, peticion };
      }

      expect(servicio.segundosRestantesSesion()).toBeNull();
      expect(enviar(servicio.solicitarRecuperacion('a@b.es'), 'recuperar-password', { correo: 'a@b.es' }, { message: 'ok' }).valor)
        .toEqual({ message: 'ok' });
      expect(enviar(servicio.restablecerPassword('tk', 'nueva1'), 'restablecer-password', { token: 'tk', contrasena_nueva: 'nueva1' }, { message: 'ok' }).valor)
        .toEqual({ message: 'ok' });

      let errorSinSesion = '';
      servicio.renovarSesion().subscribe({ error: (error: Error) => (errorSinSesion = error.message) });
      expect(errorSinSesion).toBe('Tu sesión ha caducado. Inicia sesión de nuevo.');

      expect(enviar(servicio.loginGoogle('cred'), 'google', { credential: 'cred' }, sesion('g', { expires_at: futuro(-5) })).error)
        .toBe('La sesión recibida no es válida.');
      expect(servicio.sesionActiva()).toBe(false);

      enviar(servicio.loginGoogle('cred'), 'google', { credential: 'cred' }, sesion('g', { expires_at: futuro(90.5) }));
      expect([servicio.sesionActiva(), servicio.usuarioActual(), servicio.segundosRestantesSesion()]).toEqual([true, usuarioPrueba, 91]);

      const renovada = enviar(servicio.renovarSesion(), 'renovar', {}, sesion('r'));
      expect(renovada.peticion.request.headers.get('Authorization')).toBe('Bearer g');
      expect(localStorage.getItem('token')).toBe('r');

      const pendiente = servicio.renovarSesion();
      localStorage.setItem('token', 'otro');
      expect(enviar(pendiente, 'renovar', {}, sesion('x')).error).toBe('La sesión ha cambiado o ha caducado.');

      localStorage.setItem('token_expira', 'nunca');
      expect(servicio.segundosRestantesSesion()).toBe(0);
    });
  });
});
