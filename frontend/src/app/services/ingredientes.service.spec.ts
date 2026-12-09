import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IngredientesService } from './ingredientes.service';

describe('IngredientesService', () => {
  let servicio: IngredientesService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [IngredientesService, provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(IngredientesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      localStorage.removeItem('token');
    }
  });

  it('buscar y porIds piden GET /api/ingredientes con su parámetro y el token solo si hay sesión', () => {
    let resultado: unknown;
    servicio.buscar('arroz').subscribe((items) => (resultado = items));
    servicio.porIds([20, 50]).subscribe();

    const [busqueda, porIds] = http.match((req) => req.url === '/api/ingredientes');
    expect(busqueda.request.method, 'buscar').toBe('GET');
    expect(busqueda.request.params.get('q'), 'buscar').toBe('arroz');
    expect(porIds.request.params.get('ids'), 'porIds').toBe('20,50');
    expect(busqueda.request.headers.has('Authorization'), 'buscar sin sesión').toBe(false);
    expect(porIds.request.headers.has('Authorization'), 'porIds sin sesión').toBe(false);
    busqueda.flush([{ id: 20, nombre: 'arroz' }]);
    porIds.flush([]);
    expect(resultado, 'respuesta de buscar').toEqual([{ id: 20, nombre: 'arroz' }]);

    localStorage.setItem('token', 'token-de-prueba');
    servicio.buscar('sal').subscribe();
    servicio.porIds([50]).subscribe();

    const conSesion = http.match((req) => req.url === '/api/ingredientes');
    expect(conSesion[0].request.headers.get('Authorization'), 'buscar con sesión').toBe('Bearer token-de-prueba');
    expect(conSesion[1].request.headers.get('Authorization'), 'porIds con sesión').toBe('Bearer token-de-prueba');
    conSesion.forEach((peticion) => peticion.flush([]));
  });
});
