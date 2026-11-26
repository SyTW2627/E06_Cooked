import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Despensa } from './despensa';
import { DespensaService } from '../../services/despensa.service';
import { IngredientesService } from '../../services/ingredientes.service';

describe('Despensa: gestionar mis ingredientes', () => {
  let componente: Despensa;

  const arroz = { ingredienteId: 20, nombre: 'arroz', cantidad: 250, unidad: 'g' };
  const sal = { ingredienteId: 50, nombre: 'sal', cantidad: null, unidad: null };

  const despensa = { listar: vi.fn(), anadir: vi.fn(), actualizar: vi.fn(), quitar: vi.fn() };
  const ingredientes = { buscar: vi.fn() };

  beforeEach(() => {
    vi.resetAllMocks();
    despensa.listar.mockReturnValue(of([arroz, sal]));

    TestBed.configureTestingModule({
      providers: [
        { provide: DespensaService, useValue: despensa },
        { provide: IngredientesService, useValue: ingredientes },
      ],
    });

    componente = TestBed.runInInjectionContext(() => new Despensa());
    componente.ngOnInit();
  });

  it('carga mi despensa al iniciar y muestra "250 g" o "Sin cantidad"', () => {
    expect(componente.items()).toEqual([arroz, sal]);
    expect(componente.cargando()).toBe(false);
    expect(componente.textoCantidad(arroz)).toBe('250 g');
    expect(componente.textoCantidad(sal)).toBe('Sin cantidad');
  });

  it('el buscador filtra solo mi despensa, sin consultar el catálogo', () => {
    componente.filtro.set('ARR');

    expect(componente.itemsFiltrados()).toEqual([arroz]);
    expect(ingredientes.buscar).not.toHaveBeenCalled();
  });

  it('las sugerencias del catálogo no incluyen lo que ya tengo', () => {
    componente.sugerencias.set([{ id: 20, nombre: 'arroz' }, { id: 30, nombre: 'setas' }]);

    expect(componente.sugerenciasFiltradas()).toEqual([{ id: 30, nombre: 'setas' }]);
  });

  it('añadir envía números y lo añade a la lista', () => {
    const setas = { ingredienteId: 30, nombre: 'setas', cantidad: 200, unidad: 'g' };
    despensa.anadir.mockReturnValue(of(setas));

    componente.elegir({ id: 30, nombre: 'setas' });
    componente.nuevaCantidad.set('200');
    componente.nuevaUnidad.set('g');
    componente.anadir();

    expect(despensa.anadir).toHaveBeenCalledWith({ ingredienteId: 30, cantidad: 200, unidad: 'g' });
    expect(componente.items()).toEqual([arroz, sal, setas]);
    expect(componente.elegido()).toBeNull();
  });

  it('si el servidor rechaza el ingrediente (409), muestra su mensaje', () => {
    despensa.anadir.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 409,
      error: { error: 'Este ingrediente ya está en tu despensa.' },
    })));

    componente.elegir({ id: 20, nombre: 'arroz' });
    componente.anadir();

    expect(despensa.anadir).toHaveBeenCalledWith({ ingredienteId: 20, cantidad: null, unidad: null });
    expect(componente.errorAccion()).toBe('Este ingrediente ya está en tu despensa.');
  });

  it('editar guarda la nueva cantidad y unidad y actualiza la tarjeta', () => {
    const arrozEditado = { ...arroz, cantidad: 1, unidad: 'kg' };
    despensa.actualizar.mockReturnValue(of(arrozEditado));

    componente.empezarEdicion(arroz);
    componente.edicionCantidad.set('1');
    componente.edicionUnidad.set('kg');
    componente.guardarEdicion();

    expect(despensa.actualizar).toHaveBeenCalledWith(20, { cantidad: 1, unidad: 'kg' });
    expect(componente.items()).toEqual([arrozEditado, sal]);
    expect(componente.editandoId()).toBeNull();
  });

  it('quitar lo elimina de la lista', () => {
    despensa.quitar.mockReturnValue(of(undefined));

    componente.quitar(20);

    expect(despensa.quitar).toHaveBeenCalledWith(20);
    expect(componente.items()).toEqual([sal]);
  });
});
