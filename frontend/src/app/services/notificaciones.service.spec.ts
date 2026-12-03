import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NotificacionesService } from './notificaciones.service';

describe('NotificacionesService', () => {
  let servicio: NotificacionesService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('token', 'token-de-prueba');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(NotificacionesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      localStorage.removeItem('token');
    }
  });

  it('lista las notificaciones con el token de la sesión', () => {
    let recibido: unknown;
    servicio.listar().subscribe(respuesta => (recibido = respuesta));

    const peticion = http.expectOne('/api/notificaciones');
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
    peticion.flush({ notificaciones: [] });

    expect(recibido).toEqual({ notificaciones: [] });
  });

  it('pide el número de no leídas', () => {
    let recibido: unknown;
    servicio.contarNoLeidas().subscribe(respuesta => (recibido = respuesta));

    const peticion = http.expectOne('/api/notificaciones/no-leidas');
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
    peticion.flush({ total: 3 });

    expect(recibido).toEqual({ total: 3 });
  });

  it('marca todo como leído con un POST sin cuerpo', () => {
    servicio.marcarLeidas().subscribe();

    const peticion = http.expectOne('/api/notificaciones/leidas');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({});
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
    peticion.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('sin token no envía la cabecera Authorization', () => {
    localStorage.removeItem('token');
    servicio.contarNoLeidas().subscribe();

    const peticion = http.expectOne('/api/notificaciones/no-leidas');
    expect(peticion.request.headers.has('Authorization')).toBe(false);
    peticion.flush({ total: 0 });
  });
});
