import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Params, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject, map, of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CocinaGuiada } from './cocina-guiada';
import { PreparacionesService } from '../../services/preparaciones.service';
import { RecetasService } from '../../services/recetas.service';
import { Preparacion } from '../../models/preparacion';

describe('CocinaGuiada', () => {
  afterEach(() => vi.restoreAllMocks());

  it('carga según el enlace, valida raciones y gestiona pasos, pausas, cierres y eliminación', () => {
    const parametros = new BehaviorSubject<Params>({ preparacion: '1', receta: '2' });
    const router = { navigate: vi.fn(() => Promise.resolve(true)) };
    const servicio = {
      listarPendientes: vi.fn(), listarHistorial: vi.fn(), obtener: vi.fn(), buscarPendiente: vi.fn(), iniciar: vi.fn(),
      cambiarRaciones: vi.fn(), completarPaso: vi.fn(), pausar: vi.fn(), reanudar: vi.fn(), finalizar: vi.fn(),
      abandonar: vi.fn(), eliminar: vi.fn(),
    };
    const recetas = { obtener: vi.fn(() => of({ id: 3, raciones: 4 })) };
    TestBed.configureTestingModule({
      providers: [
        { provide: ActivatedRoute, useValue: { queryParamMap: parametros.pipe(map(convertToParamMap)) } },
        { provide: Router, useValue: router },
        { provide: PreparacionesService, useValue: servicio },
        { provide: RecetasService, useValue: recetas },
      ],
    });
    const cocina = TestBed.runInInjectionContext(() => new CocinaGuiada());

    const preparacion = (estado: Preparacion['estado'], completados = 0, pasoActual = 1) => ({
      id: 12, titulo: 'Tortilla', raciones: 2, estado, paso_actual: pasoActual,
      pasos: [1, 2].map(numero => ({ numero, completado_en: numero <= completados ? '2026-12-12' : null })),
    }) as unknown as Preparacion;
    const responde = (valor: Preparacion) => of({ preparacion: valor });
    const falla = (status: number, mensaje?: string) =>
      throwError(() => new HttpErrorResponse({ status, error: mensaje ? { error: mensaje } : null }));
    const navegaA = (queryParams: object) =>
      expect(router.navigate).toHaveBeenLastCalledWith([], expect.objectContaining({ queryParams, replaceUrl: true }));

    cocina.ngOnInit();
    expect([cocina.error(), cocina.cargando()]).toEqual(['El enlace de cocina guiada no es válido.', false]);
    parametros.next({ receta: '0' });
    expect(cocina.error()).toBe('El identificador del enlace no es válido.');
    parametros.next({ pagina_historial: 'x' });
    expect(cocina.error()).toBe('La página del historial no es válida.');

    servicio.listarPendientes.mockReturnValue(of({ preparaciones: [{ id: 5 }] }));
    servicio.listarHistorial.mockReturnValue(of({ preparaciones: [{ id: 6 }], pagina: 2, total: 25 }));
    parametros.next({ pagina_historial: '2' });
    expect([cocina.pendientes(), cocina.historial(), cocina.paginaHistorial(), cocina.totalPaginasHistorial()])
      .toEqual([[{ id: 5 }], [{ id: 6 }], 2, 3]);

    servicio.buscarPendiente.mockReturnValueOnce(of({ preparacion: null })).mockReturnValueOnce(of({ preparacion: { id: 12 } }));
    parametros.next({ receta: '3' });
    expect([cocina.receta(), cocina.preparacion(), cocina.raciones()]).toEqual([{ id: 3, raciones: 4 }, null, '4']);
    servicio.obtener.mockReturnValueOnce(responde(preparacion('en_curso'))).mockReturnValueOnce(falla(401)).mockReturnValueOnce(falla(500));
    parametros.next({ receta: '3' });
    expect([cocina.preparacion()?.estado, cocina.raciones()]).toEqual(['en_curso', '2']);
    parametros.next({ preparacion: '12' });
    expect(cocina.error()).toBe('Tu sesión ha caducado. Inicia sesión de nuevo.');
    parametros.next({ preparacion: '12' });
    expect(cocina.error()).toBe('No se pudieron cargar los datos.');

    cocina.receta.set({ id: 3, raciones: 4 } as never);
    cocina.raciones.set('0');
    cocina.iniciar();
    expect(cocina.error()).toBe('Introduce un número de raciones entre 1 y 100.');
    cocina.raciones.set('3');
    servicio.iniciar.mockReturnValueOnce(falla(409, 'Ya tienes una preparación.')).mockReturnValueOnce(responde(preparacion('en_curso')));
    cocina.iniciar();
    expect(cocina.error()).toBe('Ya tienes una preparación.');
    cocina.iniciar();
    expect(servicio.iniciar).toHaveBeenLastCalledWith(3, 3);
    expect(cocina.aviso()).toBe('Preparación iniciada correctamente.');
    navegaA({ preparacion: 12 });
    cocina.iniciar();
    expect(servicio.iniciar).toHaveBeenCalledTimes(2);

    const evento = { preventDefault: vi.fn() } as unknown as Event;
    cocina.raciones.set('5');
    servicio.cambiarRaciones.mockReturnValueOnce(responde({ ...preparacion('en_curso'), raciones: 5 })).mockReturnValueOnce(falla(500));
    cocina.guardarRaciones(evento);
    expect([cocina.raciones(), cocina.aviso()]).toEqual(['5', 'Raciones actualizadas correctamente.']);
    cocina.guardarRaciones(evento);
    expect(cocina.error()).toBe('No se pudieron actualizar las raciones.');
    expect([cocina.cantidadAjustada(100, 2), cocina.cantidadAjustada(null, 2), cocina.mostrarCantidad(null), cocina.mostrarCantidad(1.5)])
      .toEqual([250, null, 'Al gusto', '1,5']);
    cocina.raciones.set('x');
    expect(cocina.cantidadAjustada(100, 2)).toBeNull();

    cocina.seleccionarPaso(2);
    cocina.seleccionarPaso(9);
    expect(cocina.pasoSeleccionado()?.numero).toBe(2);
    cocina.volverAlPasoActual();
    expect(cocina.pasoSeleccionado()?.numero).toBe(1);

    servicio.completarPaso.mockReturnValueOnce(falla(409)).mockReturnValueOnce(responde(preparacion('en_curso', 1, 2)))
      .mockReturnValueOnce(responde(preparacion('en_curso', 2, 2)));
    cocina.completarPasoActual();
    expect(cocina.error()).toBe('No se pudo completar el paso.');
    cocina.completarPasoActual();
    expect(cocina.aviso()).toBe('Paso completado. Continúa con el paso 2.');
    cocina.completarPasoActual();
    expect([cocina.aviso(), cocina.pasosTerminados()]).toEqual(['Has completado todos los pasos.', true]);
    cocina.completarPasoActual();
    expect(servicio.completarPaso).toHaveBeenCalledTimes(3);

    servicio.pausar.mockReturnValueOnce(falla(401)).mockReturnValueOnce(responde(preparacion('pausada', 2, 2)));
    servicio.reanudar.mockReturnValueOnce(responde(preparacion('en_curso', 2, 2)));
    cocina.pausarPreparacion();
    expect(cocina.error()).toBe('Tu sesión ha caducado. Vuelve a iniciar sesión.');
    cocina.reanudarPreparacion();
    cocina.pausarPreparacion();
    expect([cocina.aviso(), cocina.revisionTemporizador()]).toEqual(['Preparación pausada. Tu progreso está guardado.', 1]);
    cocina.reanudarPreparacion();
    expect(cocina.aviso()).toBe('Preparación reanudada.');

    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    servicio.abandonar.mockReturnValueOnce(falla(500, 'No se puede abandonar.'));
    cocina.abandonarPreparacion();
    cocina.abandonarPreparacion();
    expect([servicio.abandonar.mock.calls.length, cocina.error()]).toEqual([1, 'No se puede abandonar.']);
    servicio.finalizar.mockReturnValueOnce(responde(preparacion('finalizada', 2, 2)));
    cocina.finalizarPreparacion();
    expect([cocina.aviso(), cocina.receta()]).toEqual(['Preparación finalizada y guardada en el historial.', null]);
    navegaA({ preparacion: 12 });

    servicio.eliminar.mockReturnValueOnce(falla(401)).mockReturnValueOnce(of(null));
    cocina.eliminarPreparacion();
    expect(cocina.error()).toBe('Tu sesión ha caducado. Vuelve a iniciar sesión.');
    cocina.eliminarPreparacion();
    expect(cocina.preparacion()).toBeNull();
    navegaA({});
    cocina.finalizarPreparacion();
    cocina.eliminarPreparacion();
    expect([servicio.finalizar.mock.calls.length, servicio.eliminar.mock.calls.length]).toEqual([1, 2]);

    expect(cocina.mostrarFecha(null)).toBe('');
    expect(cocina.mostrarFecha('2026-12-12T10:00:00Z')).toContain('2026');
  });
});
