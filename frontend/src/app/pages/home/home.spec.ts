import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Home } from './home';
import { RecetasService } from '../../services/recetas.service';
import { AuthService } from '../../services/auth.service';
import { RecomendacionesService } from '../../services/recomendaciones.services';
import { DespensaService } from '../../services/despensa.service';
import { PreparacionesService } from '../../services/preparaciones.service';

// Solo el bloque "De tu despensa a tu plato". Todos los servicios están simulados.
describe('Home: De tu despensa a tu plato', () => {
  const recetas = { listar: vi.fn(), obtener: vi.fn() };
  const recomendaciones = { obtener: vi.fn() };
  const auth = { sesionActiva: vi.fn(), usuarioActual: vi.fn() };
  const despensa = { listar: vi.fn(), quitar: vi.fn() };
  const preparaciones = { listarPendientes: vi.fn() };

  const ingrediente = (id: number) => ({ ingredienteId: id, nombre: `ingrediente ${id}`, cantidad: null, unidad: null });

  function crearComponente() {
    TestBed.configureTestingModule({
      providers: [
        { provide: RecetasService, useValue: recetas },
        { provide: RecomendacionesService, useValue: recomendaciones },
        { provide: AuthService, useValue: auth },
        { provide: DespensaService, useValue: despensa },
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: PreparacionesService, useValue: preparaciones },
      ],
    });
    const componente = TestBed.runInInjectionContext(() => new Home());
    componente.ngOnInit();
    return componente;
  }

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    // Receta del día: sin recetas, para no depender de ella.
    recetas.listar.mockReturnValue(of({ items: [], total: 0 }));
    recomendaciones.obtener.mockReturnValue(of([]));
    auth.sesionActiva.mockReturnValue(true);
    preparaciones.listarPendientes.mockReturnValue(of({ preparaciones: [] }));
  });

  it('sin sesión no pide la despensa', () => {
    auth.sesionActiva.mockReturnValue(false);

    const componente = crearComponente();

    expect(despensa.listar).not.toHaveBeenCalled();
    expect(componente.conSesion()).toBe(false);
    expect(componente.despensa()).toEqual([]);
  });

  it('con sesión carga la despensa y con 8 ingredientes muestra 6 chips y "+2"', () => {
    const ocho = [1, 2, 3, 4, 5, 6, 7, 8].map(ingrediente);
    despensa.listar.mockReturnValue(of(ocho));

    const componente = crearComponente();

    expect(componente.cargandoDespensa()).toBe(false);
    expect(componente.chipsDespensa()).toEqual(ocho.slice(0, 6));
    expect(componente.despensaRestantes()).toBe(2);
  });

  it('quitar llama al servicio y lo saca de la lista', () => {
    despensa.listar.mockReturnValue(of([ingrediente(1), ingrediente(2)]));
    despensa.quitar.mockReturnValue(of(undefined));
    const componente = crearComponente();

    componente.quitarDeDespensa(1);

    expect(despensa.quitar).toHaveBeenCalledWith(1);
    expect(componente.despensa()).toEqual([ingrediente(2)]);
  });

  it('si falla cargar la despensa, deja de cargar y muestra el error', () => {
    despensa.listar.mockReturnValue(throwError(() => new Error('500')));

    const componente = crearComponente();

    expect(componente.cargandoDespensa()).toBe(false);
    expect(componente.errorDespensa()).toBe('No se ha podido cargar tu despensa.');
  });

  it('si falla quitar, la lista no cambia y muestra el error hasta la siguiente acción correcta', () => {
    despensa.listar.mockReturnValue(of([ingrediente(1), ingrediente(2)]));
    despensa.quitar.mockReturnValue(throwError(() => new Error('500')));
    const componente = crearComponente();

    componente.quitarDeDespensa(1);

    expect(componente.despensa()).toEqual([ingrediente(1), ingrediente(2)]);
    expect(componente.errorDespensa()).toBe('No se ha podido actualizar tu despensa.');

    despensa.quitar.mockReturnValue(of(undefined));
    componente.quitarDeDespensa(1);

    expect(componente.errorDespensa()).toBe('');
  });
});
