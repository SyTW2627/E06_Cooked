import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RecomendacionesService } from './recomendaciones.services';

describe('RecomendacionesService', () => {
  let servicio: RecomendacionesService;
  let http: HttpTestingController;

  const preparar = () => {
    localStorage.setItem('token', 'token-de-prueba');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(RecomendacionesService);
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

  const peticion = () =>
    http.expectOne((r) => r.url === '/api/usuario/me/recomendaciones');

  it('envía todos los filtros activos con el nombre que espera el back, no envía los filtros sin valor y sin filtros no envía ningún parámetro y devuelve la lista de recomendaciones', () => {
    {
      servicio
        .obtener({
          limite: 6, tiempoMax: 30, kcalMax: 400, categoria: 2,
          proteinasMin: 20, hidratosMax: 30, grasasMax: 15,
        })
        .subscribe();

      const p = peticion();
      expect(p.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
      expect(p.request.params.toString()).toBe(
        'limite=6&tiempo_max=30&kcal_max=400&categoria=2&proteinas_min=20&hidratos_max=30&grasas_max=15'
      );
      p.flush({ recomendaciones: [] });
    }

    reiniciar();

    {
      servicio.obtener({ limite: 6, proteinasMin: 20 }).subscribe();

      const p = peticion();
      expect(p.request.params.keys()).toEqual(['limite', 'proteinas_min']);
      p.flush({ recomendaciones: [] });
    }

    reiniciar();

    {
      let recibido: unknown;
      servicio.obtener().subscribe((lista) => (recibido = lista));

      const p = peticion();
      expect(p.request.params.keys()).toEqual([]);
      p.flush({ recomendaciones: [{ recetaId: 1 }] });

      expect(recibido).toEqual([{ recetaId: 1 }]);
    }
  }, 15_000);
});
