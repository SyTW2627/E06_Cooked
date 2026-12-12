import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { PreferenciasService } from './preferencias.services';
import { Preferencias } from '../models/preferencias';

describe('PreferenciasService', () => {
  afterEach(() => localStorage.removeItem('token'));

  it('lee y guarda las preferencias del usuario devolviendo solo las preferencias', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const servicio = TestBed.inject(PreferenciasService);
    const http = TestBed.inject(HttpTestingController);
    const preferencias = { dificultad: 'facil' } as unknown as Preferencias;
    const resultados: Preferencias[] = [];

    servicio.obtener().subscribe(valor => resultados.push(valor));
    const lectura = http.expectOne('/api/usuario/me/preferencias');
    expect(lectura.request.method).toBe('GET');
    expect(lectura.request.headers.has('Authorization')).toBe(false);
    lectura.flush({ preferencias });

    localStorage.setItem('token', 't');
    servicio.guardar(preferencias).subscribe(valor => resultados.push(valor));
    const escritura = http.expectOne('/api/usuario/me/preferencias');
    expect(escritura.request.method).toBe('PUT');
    expect(escritura.request.body).toBe(preferencias);
    expect(escritura.request.headers.get('Authorization')).toBe('Bearer t');
    escritura.flush({ message: 'ok', preferencias });

    expect(resultados).toEqual([preferencias, preferencias]);
    http.verify();
  });
});
