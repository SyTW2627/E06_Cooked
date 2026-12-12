import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Preferencias } from './preferencias';
import { PreferenciasService } from '../../services/preferencias.services';
import { CategoriasService } from '../../services/categorias.service';
import { IngredientesService } from '../../services/ingredientes.service';

describe('Preferencias', () => {
  const ajo = { id: 20, nombre: 'ajo' };
  const cebolla = { id: 30, nombre: 'cebolla' };
  const preferencias = { obtener: vi.fn(), guardar: vi.fn() };
  const categorias = { listar: vi.fn(() => of([{ id: 1, nombre: 'Postres' }, { id: 2, nombre: 'Cenas' }])) };
  const ingredientes = { buscar: vi.fn(), porIds: vi.fn(() => of([ajo])) };
  const router = { navigate: vi.fn() };

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function crear(modo: string | undefined, favoritas: number[], excluidos: number[]) {
    TestBed.resetTestingModule();
    preferencias.obtener.mockReturnValue(of({ categorias_favoritas: favoritas, ingredientes_excluidos: excluidos }));
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { data: { modo } } } },
        { provide: PreferenciasService, useValue: preferencias },
        { provide: CategoriasService, useValue: categorias },
        { provide: IngredientesService, useValue: ingredientes },
      ],
    });
    const fixture = TestBed.createComponent(Preferencias);
    fixture.detectChanges();
    return { fixture, componente: fixture.componentInstance, texto: () => (fixture.detectChanges(), fixture.nativeElement.textContent) };
  }

  it('carga, edita, busca y guarda las preferencias en registro y en perfil', () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'log').mockImplementation(() => undefined);

    const registro = crear('registro', [1], [20]);
    expect(registro.componente.modo).toBe('registro');
    expect(ingredientes.porIds).toHaveBeenCalledWith([20]);
    expect(registro.texto()).toContain('Postres');
    expect(registro.texto()).toContain('ajo');

    registro.componente.alternarCategoria(2);
    registro.componente.alternarCategoria(1);
    expect([registro.componente.estaElegida(1), registro.componente.estaElegida(2)]).toEqual([false, true]);

    ingredientes.buscar.mockReturnValueOnce(of([ajo, cebolla])).mockReturnValueOnce(throwError(() => new Error('caída')));
    registro.componente.busqueda.setValue(' ce ');
    vi.advanceTimersByTime(300);
    expect(ingredientes.buscar).toHaveBeenCalledWith('ce');
    expect(registro.componente.sugerenciasFiltradas()).toEqual([cebolla]);
    expect(registro.texto()).toContain('cebolla');

    registro.componente.anadirIngrediente(cebolla);
    registro.componente.anadirIngrediente(cebolla);
    registro.componente.quitarIngrediente(20);
    expect(registro.componente.ingredientesExcluidos()).toEqual([cebolla]);

    registro.componente.busqueda.setValue('xx');
    vi.advanceTimersByTime(300);
    expect(registro.componente.sugerencias()).toEqual([]);

    preferencias.guardar
      .mockReturnValueOnce(of({}))
      .mockReturnValueOnce(throwError(() => ({ error: { error: 'Categoría desconocida' } })))
      .mockReturnValueOnce(throwError(() => ({})))
      .mockReturnValueOnce(of({}));
    registro.componente.guardar();
    expect(preferencias.guardar).toHaveBeenCalledWith({ categorias_favoritas: [2], ingredientes_excluidos: [30] });
    expect(registro.texto()).toContain('¡Tus preferencias se han guardado correctamente!');
    registro.componente.guardar();
    expect(registro.texto()).toContain('Categoría desconocida');
    registro.componente.guardar();
    expect(registro.componente.errorGuardado()).toBe('No se pudieron guardar tus preferencias.');
    registro.componente.guardarYSalir();
    registro.componente.omitir();
    expect(router.navigate.mock.calls).toEqual([[['/']], [['/']]]);

    const perfil = crear(undefined, [], []);
    expect(perfil.componente.modo).toBe('perfil');
    expect(ingredientes.porIds).toHaveBeenCalledOnce();
    preferencias.guardar.mockReturnValueOnce(of({}));
    perfil.componente.guardarYSalir();
    expect(router.navigate).toHaveBeenLastCalledWith(['/perfil']);

    preferencias.guardar.mockClear();
    categorias.listar.mockReturnValueOnce(throwError(() => new Error('caída')));
    const fallida = crear('perfil', [], []);
    expect(fallida.texto()).toContain('No se pudieron cargar tus preferencias.');
    fallida.componente.guardar();
    expect(preferencias.guardar).not.toHaveBeenCalled();
  });
});
