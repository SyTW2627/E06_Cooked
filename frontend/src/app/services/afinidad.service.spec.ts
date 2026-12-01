import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AfinidadService } from './afinidad.service';
import { Afinidad } from '../models/afinidad';

describe('AfinidadService', () => {
  let servicio: AfinidadService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('token', 'token-de-prueba');
    TestBed.configureTestingModule({
      providers: [AfinidadService, provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(AfinidadService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      localStorage.removeItem('token');
    }
  });

  it('obtener pide GET /api/recetas/:id/afinidad con el token y devuelve la afinidad', () => {
    const afinidad: Afinidad = {
      estado: 'calculada',
      afinidad: 72,
      motivo: 'Popular',
      personalizada: true,
      desglose: { contenido: null, popularidad: { puntuacion: 72, peso: 0.3 }, colaborativo: null },
    };
    let resultado: Afinidad | undefined;
    servicio.obtener(5).subscribe((a) => (resultado = a));

    const peticion = http.expectOne('/api/recetas/5/afinidad');
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
    peticion.flush({ afinidad });

    expect(resultado).toEqual(afinidad);
  });
});
