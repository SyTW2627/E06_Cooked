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

  const preparar = () => {
    localStorage.setItem('token', 'token-de-prueba');
    TestBed.configureTestingModule({
      providers: [DespensaService, provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(DespensaService);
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

  it('listar pide GET /api/despensa con el token y devuelve los items, anadir hace POST con ingredienteId, cantidad y unidad y devuelve el ingrediente, actualizar hace PATCH /api/despensa/:id con la cantidad y la unidad y quitar hace DELETE /api/despensa/:id', () => {
    {
      let resultado: IngredienteDespensa[] = [];
      servicio.listar().subscribe((items) => (resultado = items));

      const peticion = http.expectOne('/api/despensa');
      expect(peticion.request.method).toBe('GET');
      expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
      peticion.flush({ items: [arroz] });

      expect(resultado).toEqual([arroz]);
    }

    reiniciar();

    {
      let resultado: IngredienteDespensa | undefined;
      servicio.anadir({ ingredienteId: 20, cantidad: 250, unidad: 'g' }).subscribe((i) => (resultado = i));

      const peticion = http.expectOne('/api/despensa');
      expect(peticion.request.method).toBe('POST');
      expect(peticion.request.body).toEqual({ ingredienteId: 20, cantidad: 250, unidad: 'g' });
      peticion.flush({ ingrediente: arroz });

      expect(resultado).toEqual(arroz);
    }

    reiniciar();

    {
      let resultado: IngredienteDespensa | undefined;
      servicio.actualizar(20, { cantidad: 1, unidad: 'kg' }).subscribe((i) => (resultado = i));

      const peticion = http.expectOne('/api/despensa/20');
      expect(peticion.request.method).toBe('PATCH');
      expect(peticion.request.body).toEqual({ cantidad: 1, unidad: 'kg' });
      peticion.flush({ ingrediente: { ...arroz, cantidad: 1, unidad: 'kg' } });

      expect(resultado).toEqual({ ...arroz, cantidad: 1, unidad: 'kg' });
    }

    reiniciar();

    {
      let terminado = false;
      servicio.quitar(20).subscribe(() => (terminado = true));

      const peticion = http.expectOne('/api/despensa/20');
      expect(peticion.request.method).toBe('DELETE');
      peticion.flush(null, { status: 204, statusText: 'No Content' });

      expect(terminado).toBe(true);
    }
  }, 15_000);

  it('disponibilidadReceta pide GET /api/despensa/recetas/:id con las raciones y recetas pide GET /api/despensa/recetas con las raciones y devuelve los items', () => {
    {
      const disponibilidad = { recetaId: 5, tieneTodo: true, tiene: [20], faltan: [], cobertura: 1 };
      let resultado: unknown;
      servicio.disponibilidadReceta(5, 4).subscribe((d) => (resultado = d));

      const peticion = http.expectOne('/api/despensa/recetas/5?raciones=4');
      expect(peticion.request.method).toBe('GET');
      expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
      peticion.flush({ disponibilidad });

      expect(resultado).toEqual(disponibilidad);
    }

    reiniciar();

    {
      let resultado: unknown;
      servicio.recetas(2).subscribe((items) => (resultado = items));

      const peticion = http.expectOne('/api/despensa/recetas?raciones=2');
      expect(peticion.request.method).toBe('GET');
      peticion.flush({ items: [{ id: 1 }] });

      expect(resultado).toEqual([{ id: 1 }]);
    }
  }, 15_000);

  it('anadirFaltanALaCompra pide POST /api/despensa/recetas/:id/compra con el lunes de esta semana y las raciones y sin sesión no envía la cabecera Authorization', () => {
    {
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
    }

    reiniciar();

    {
      localStorage.removeItem('token');

      servicio.listar().subscribe();

      const peticion = http.expectOne('/api/despensa');
      expect(peticion.request.headers.has('Authorization'), 'sin token').toBe(false);
      peticion.flush({ items: [] });
    }
  }, 15_000);
});
