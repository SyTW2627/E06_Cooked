import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

  it('disponibilidadReceta pide GET /api/despensa/recetas/:id con las raciones', () => {
    const disponibilidad = { recetaId: 5, tieneTodo: true, tiene: [20], faltan: [], cobertura: 1 };
    let resultado: unknown;
    servicio.disponibilidadReceta(5, 4).subscribe((d) => (resultado = d));

    const peticion = http.expectOne('/api/despensa/recetas/5?raciones=4');
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
    peticion.flush({ disponibilidad });

    expect(resultado).toEqual(disponibilidad);
  });

  it('recetas pide GET /api/despensa/recetas con las raciones y devuelve los items', () => {
    let resultado: unknown;
    servicio.recetas(2).subscribe((items) => (resultado = items));

    const peticion = http.expectOne('/api/despensa/recetas?raciones=2');
    expect(peticion.request.method).toBe('GET');
    peticion.flush({ items: [{ id: 1 }] });

    expect(resultado).toEqual([{ id: 1 }]);
  });

  it('anadirFaltanALaCompra pide POST /api/despensa/recetas/:id/compra con el lunes de esta semana y las raciones', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 3)); 
    let resultado: unknown;
    servicio.anadirFaltanALaCompra(5, 3).subscribe((anadidos) => (resultado = anadidos));
    vi.useRealTimers();

    const peticion = http.expectOne('/api/despensa/recetas/5/compra');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
    expect(peticion.request.body).toEqual({ fechaInicio: '2026-11-30', raciones: 3 });
    peticion.flush({ anadidos: 2, fecha_inicio: '2026-11-30' });

    expect(resultado).toBe(2);
  });

  it('sin sesión no envía la cabecera Authorization', () => {
    localStorage.removeItem('token');

    servicio.listar().subscribe();

    const peticion = http.expectOne('/api/despensa');
    expect(peticion.request.headers.has('Authorization'), 'sin token').toBe(false);
    peticion.flush({ items: [] });
  });
});
