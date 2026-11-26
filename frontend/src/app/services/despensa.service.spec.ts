import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DespensaService } from './despensa.service';
import { IngredienteDespensa } from '../models/despensa';

describe('DespensaService', () => {
  let servicio: DespensaService;
  let http: HttpTestingController;
  const arroz: IngredienteDespensa = { ingredienteId: 20, nombre: 'arroz', cantidad: 250, unidad: 'g' };

  beforeEach(() => {
    localStorage.setItem('token', 'token-de-prueba');
    TestBed.configureTestingModule({
      providers: [DespensaService, provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(DespensaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      localStorage.removeItem('token');
    }
  });

  it('listar pide GET /api/despensa con el token y devuelve los items', () => {
    let resultado: IngredienteDespensa[] = [];
    servicio.listar().subscribe((items) => (resultado = items));

    const peticion = http.expectOne('/api/despensa');
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
    peticion.flush({ items: [arroz] });

    expect(resultado).toEqual([arroz]);
  });

  it('anadir hace POST con ingredienteId, cantidad y unidad y devuelve el ingrediente', () => {
    let resultado: IngredienteDespensa | undefined;
    servicio.anadir({ ingredienteId: 20, cantidad: 250, unidad: 'g' }).subscribe((i) => (resultado = i));

    const peticion = http.expectOne('/api/despensa');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ ingredienteId: 20, cantidad: 250, unidad: 'g' });
    peticion.flush({ ingrediente: arroz });

    expect(resultado).toEqual(arroz);
  });

  it('actualizar hace PATCH /api/despensa/:id con la cantidad y la unidad', () => {
    let resultado: IngredienteDespensa | undefined;
    servicio.actualizar(20, { cantidad: 1, unidad: 'kg' }).subscribe((i) => (resultado = i));

    const peticion = http.expectOne('/api/despensa/20');
    expect(peticion.request.method).toBe('PATCH');
    expect(peticion.request.body).toEqual({ cantidad: 1, unidad: 'kg' });
    peticion.flush({ ingrediente: { ...arroz, cantidad: 1, unidad: 'kg' } });

    expect(resultado).toEqual({ ...arroz, cantidad: 1, unidad: 'kg' });
  });

  it('quitar hace DELETE /api/despensa/:id', () => {
    let terminado = false;
    servicio.quitar(20).subscribe(() => (terminado = true));

    const peticion = http.expectOne('/api/despensa/20');
    expect(peticion.request.method).toBe('DELETE');
    peticion.flush(null, { status: 204, statusText: 'No Content' });

    expect(terminado).toBe(true);
  });
});
