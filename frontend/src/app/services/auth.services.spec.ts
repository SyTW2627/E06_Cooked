import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../app/services/auth.service';
import { LoginRespuesta, Usuario } from '../../app/models/auth';
import { vi } from 'vitest';
import { computed } from '@angular/core';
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
  beforeEach(() => {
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
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      vi.restoreAllMocks();
      localStorage.removeItem('token');
      localStorage.removeItem('token_expira');
      localStorage.removeItem('usuario');
    }
  });

  it('considera inactiva una sesión caducada', () => {
    // Preparar una sesión cuya fecha de caducidad ya pasó.
    localStorage.setItem('token', 'token-de-prueba');
    localStorage.setItem(
      'token_expira',
      String(Date.now() - 60_000)
    );


    const servicio = TestBed.inject(AuthService);

    expect(servicio.sesionActiva()).toBe(false);
  });

  it('considera inactiva una sesión sin token', () => {
    localStorage.setItem(
      'token_expira',
      String(Date.now() + 60_000)
    );

    const servicio = TestBed.inject(AuthService);

    expect(servicio.sesionActiva()).toBe(false);
  });

  it('considera activa una sesión con token y fecha futura', () => {
    localStorage.setItem('token', 'token-de-prueba');
    localStorage.setItem(
      'token_expira',
      String(Date.now() + 60_000)
    );

    const servicio = TestBed.inject(AuthService);

    expect(servicio.sesionActiva()).toBe(true);
  });

  it('considera inactiva una sesión con caducidad inválida', () => {
    localStorage.setItem('token', 'token-de-prueba');
    localStorage.setItem('token_expira', 'fecha-invalida');

    const servicio = TestBed.inject(AuthService);

    expect(servicio.sesionActiva()).toBe(false);
  });

  it('elimina los datos y desactiva la sesión al cerrarla', () => {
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
  });


  it('envía las credenciales y guarda la sesión tras un login correcto', () => {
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
  });

  it('no crea una sesión cuando el login devuelve un error', () => {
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
  });



  it('devuelve null cuando no hay un usuario guardado', () => {
    const servicio = TestBed.inject(AuthService);

    expect(servicio.usuarioActual()).toBeNull();
  });

  it('devuelve null cuando el usuario guardado contiene JSON inválido', () => {
    localStorage.setItem('usuario', '{json-invalido');

    const servicio = TestBed.inject(AuthService);

    expect(servicio.usuarioActual()).toBeNull();
  });

  it('envía los datos de registro y devuelve el usuario creado', () => {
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
  });

  it('propaga el error cuando la API rechaza el registro', () => {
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
  });

  it('sincroniza reactivamente el usuario, actualiza el avatar y limpia la sesión', () => {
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
  });
});
