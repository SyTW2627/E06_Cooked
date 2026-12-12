import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Despensa } from './despensa';
import { DespensaService } from '../../services/despensa.service';
import { IngredientesService } from '../../services/ingredientes.service';

describe('Despensa: gestionar mis ingredientes', () => {
  let componente: Despensa;

  const arroz = { ingredienteId: 20, nombre: 'arroz', cantidad: 250, unidad: 'g' };
  const sal = { ingredienteId: 50, nombre: 'sal', cantidad: null, unidad: null };

  const despensa = {
    listar: vi.fn(),
    anadir: vi.fn(),
    actualizar: vi.fn(),
    quitar: vi.fn(),
    recetas: vi.fn(),
    anadirFaltanALaCompra: vi.fn(),
  };
  const ingredientes = { buscar: vi.fn() };

  const prepararPrueba = () => {
    vi.resetAllMocks();
    despensa.listar.mockReturnValue(of([arroz, sal]));
    despensa.recetas.mockReturnValue(of([]));

    TestBed.configureTestingModule({
      providers: [
        { provide: DespensaService, useValue: despensa },
        { provide: IngredientesService, useValue: ingredientes },
      ],
    });

    componente = TestBed.runInInjectionContext(() => new Despensa());
    componente.ngOnInit();
  };
  beforeEach(prepararPrueba);

  function reiniciar() {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    prepararPrueba();
  }

  describe('¿Qué puedes cocinar?', () => {
    const falta = (nombre: string) => ({ ingredienteId: 1, nombre, cantidad: 1, unidad: 'ud' });
    const tortilla = { id: 1, titulo: 'Tortilla', tieneTodo: true, faltan: [] };
    const arrozSetas = { id: 2, titulo: 'Arroz con setas', tieneTodo: false, faltan: [falta('setas'), falta('caldo')] };

    it('pide las recetas con 2 raciones y las separa en "Tienes todo" y "Con un poco más"', () => {
      despensa.recetas.mockReturnValue(of([tortilla, arrozSetas]));
      componente.ngOnInit();

      expect(despensa.recetas).toHaveBeenLastCalledWith(2);
      expect(componente.tienesTodo().map((r) => r.id)).toEqual([1]);
      expect(componente.conUnPocoMas().map((r) => r.id)).toEqual([2]);
    });

    it('texto de lo que falta con', () => {
      for (const [_caso, faltan, esperado] of [
        ['un ingrediente, en singular', [falta('setas')], 'Te falta 1 ingrediente: setas'],
        ['dos ingredientes', [falta('setas'), falta('caldo')], 'Te faltan 2 ingredientes: setas, caldo'],
        ['más de 3: solo 3 nombres y "y N más"',
          [falta('setas'), falta('caldo'), falta('nata'), falta('queso'), falta('vino')],
          'Te faltan 5 ingredientes: setas, caldo, nata y 2 más'],
      ] satisfies [string, { ingredienteId: number; nombre: string; cantidad: number; unidad: string; }[], string][]) {
        reiniciar();

        expect(componente.textoFaltanReceta({ faltan } as never)).toBe(esperado);
      }
    }, 15_000);

    it('cambiar las raciones vuelve a pedir las recetas, entre 1 y 100 y añadir o quitar un ingrediente recarga las recetas', () => {
      componente.cambiarRacionesCocinar(1);
      expect(despensa.recetas).toHaveBeenLastCalledWith(3);

      componente.cambiarRacionesCocinar(-10);
      expect(despensa.recetas).toHaveBeenLastCalledWith(1);

      reiniciar();

      despensa.anadir.mockReturnValue(of({ ingredienteId: 30, nombre: 'setas', cantidad: null, unidad: null }));
      despensa.quitar.mockReturnValue(of(undefined));
      despensa.recetas.mockClear();

      componente.elegir({ id: 30, nombre: 'setas' });
      componente.anadir();
      componente.quitar(20);

      expect(despensa.recetas).toHaveBeenCalledTimes(2);
    }, 15_000);
  });

  describe('Añadir lo que falta a la compra', () => {
    const conFalta = (id: number) => ({ id, titulo: `Receta ${id}`, tieneTodo: false, faltan: [] });

    it('muestra "Buscando recetas" mientras llegan y deja de hacerlo al llegar o al fallar, enseña 4 recetas de "Con un poco más" y "ver más" muestra el resto y envía el id de la receta y las raciones elegidas, la marca como añadida y avisa', () => {
      const respuesta = new Subject<never[]>();
      despensa.recetas.mockReturnValue(respuesta);

      componente.cargarRecetas();
      expect(componente.cargandoRecetas()).toBe(true);

      respuesta.next([]);
      expect(componente.cargandoRecetas()).toBe(false);

      despensa.recetas.mockReturnValue(throwError(() => new Error('caída')));
      componente.cargarRecetas();
      expect(componente.cargandoRecetas()).toBe(false);

      reiniciar();

      despensa.recetas.mockReturnValue(of([1, 2, 3, 4, 5, 6].map(conFalta)));
      componente.cargarRecetas();

      expect(componente.conUnPocoMasVisibles().map((r) => r.id)).toEqual([1, 2, 3, 4]);

      componente.verTodasRecetas.set(true);
      expect(componente.conUnPocoMasVisibles().map((r) => r.id)).toEqual([1, 2, 3, 4, 5, 6]);

      reiniciar();

      despensa.anadirFaltanALaCompra.mockReturnValue(of(2));

      componente.anadirALaCompra(conFalta(7) as never);

      expect(despensa.anadirFaltanALaCompra).toHaveBeenCalledExactlyOnceWith(7, 2);
      expect(componente.anadidasALaCompra()).toEqual([7]);
      expect(componente.anadiendoId()).toBeNull();
      expect(componente.mensajeCompra()).toBe(
        'Añadido a tu lista. Si regeneras la lista en el planificador, se recalculará.'
      );
    }, 15_000);

    it('un segundo clic (en curso o ya añadida) no vuelve a enviar nada y si falla, muestra el error y se puede volver a intentar', () => {
      const respuesta = new Subject<number>();
      despensa.anadirFaltanALaCompra.mockReturnValue(respuesta);

      componente.anadirALaCompra(conFalta(7) as never);
      componente.anadirALaCompra(conFalta(7) as never);
      respuesta.next(1);
      componente.anadirALaCompra(conFalta(7) as never);

      expect(despensa.anadirFaltanALaCompra).toHaveBeenCalledOnce();

      reiniciar();

      despensa.anadirFaltanALaCompra.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));

      componente.anadirALaCompra(conFalta(7) as never);

      expect(componente.errorAccion()).toBe('No se pudo añadir a la lista de la compra.');
      expect(componente.anadidasALaCompra()).toEqual([]);
      expect(componente.anadiendoId()).toBeNull();
      expect(componente.mensajeCompra()).toBe('');
    }, 15_000);
  });

  it('carga mi despensa al iniciar, muestra "250 g" o "Sin cantidad", filtra solo mi despensa y no sugiere lo que ya tengo, añadir envía números y lo añade a la lista y si el servidor rechaza el ingrediente (409), muestra su mensaje', () => {
    expect(componente.items()).toEqual([arroz, sal]);
    expect(componente.cargando()).toBe(false);
    expect(componente.textoCantidad(arroz)).toBe('250 g');
    expect(componente.textoCantidad(sal)).toBe('Sin cantidad');

    componente.filtro.set('ARR');
    componente.sugerencias.set([{ id: 20, nombre: 'arroz' }, { id: 30, nombre: 'setas' }]);

    expect(componente.itemsFiltrados()).toEqual([arroz]);
    expect(ingredientes.buscar).not.toHaveBeenCalled();
    expect(componente.sugerenciasFiltradas()).toEqual([{ id: 30, nombre: 'setas' }]);

    reiniciar();

    const setas = { ingredienteId: 30, nombre: 'setas', cantidad: 200, unidad: 'g' };
    despensa.anadir.mockReturnValue(of(setas));

    componente.elegir({ id: 30, nombre: 'setas' });
    componente.nuevaCantidad.set('200');
    componente.nuevaUnidad.set('g');
    componente.anadir();

    expect(despensa.anadir).toHaveBeenCalledWith({ ingredienteId: 30, cantidad: 200, unidad: 'g' });
    expect(componente.items()).toEqual([arroz, sal, setas]);
    expect(componente.elegido()).toBeNull();

    reiniciar();

    despensa.anadir.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 409,
      error: { error: 'Este ingrediente ya está en tu despensa.' },
    })));

    componente.elegir({ id: 20, nombre: 'arroz' });
    componente.anadir();

    expect(despensa.anadir).toHaveBeenCalledWith({ ingredienteId: 20, cantidad: null, unidad: null });
    expect(componente.errorAccion()).toBe('Este ingrediente ya está en tu despensa.');
  }, 15_000);

  it('editar guarda la nueva cantidad y unidad y actualiza la tarjeta, quitar lo elimina de la lista, el buscador del catálogo espera 300 ms, ignora menos de 2 letras y vacía las sugerencias si el catálogo falla y si falla la carga muestra el error y deja de cargar', () => {
    const arrozEditado = { ...arroz, cantidad: 1, unidad: 'kg' };
    despensa.actualizar.mockReturnValue(of(arrozEditado));

    componente.empezarEdicion(arroz);
    componente.edicionCantidad.set('1');
    componente.edicionUnidad.set('kg');
    componente.guardarEdicion();

    expect(despensa.actualizar).toHaveBeenCalledWith(20, { cantidad: 1, unidad: 'kg' });
    expect(componente.items()).toEqual([arrozEditado, sal]);
    expect(componente.editandoId()).toBeNull();

    reiniciar();

    despensa.quitar.mockReturnValue(of(undefined));

    componente.quitar(20);

    expect(despensa.quitar).toHaveBeenCalledWith(20);
    expect(componente.items()).toEqual([sal]);

    reiniciar();

    vi.useFakeTimers();
    componente.sugerencias.set([{ id: 1, nombre: 'antigua' }]);

    componente.busquedaCatalogo.setValue(' a ');
    vi.advanceTimersByTime(300);
    expect(ingredientes.buscar).not.toHaveBeenCalled();
    expect(componente.sugerencias()).toEqual([]);

    ingredientes.buscar.mockReturnValue(of([{ id: 30, nombre: 'setas' }]));
    componente.busquedaCatalogo.setValue('setas');
    vi.advanceTimersByTime(299);
    expect(ingredientes.buscar).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(ingredientes.buscar).toHaveBeenCalledWith('setas');
    expect(componente.sugerencias()).toEqual([{ id: 30, nombre: 'setas' }]);

    ingredientes.buscar.mockReturnValue(throwError(() => new Error('caída')));
    componente.busquedaCatalogo.setValue('caldo');
    vi.advanceTimersByTime(300);
    expect(componente.sugerencias()).toEqual([]);

    vi.useRealTimers();

    reiniciar();

    despensa.listar.mockReturnValue(throwError(() => new Error('caída')));

    componente.ngOnInit();

    expect(componente.errorCarga()).toBe('No se pudo cargar tu despensa.');
    expect(componente.cargando()).toBe(false);
  }, 15_000);

  it('abre el formulario, cancela una edición y muestra los errores al guardar y al quitar y no envía nada sin ingrediente elegido, sin unidad o sin edición abierta, y edita vacío lo que no tiene cantidad', () => {
    componente.alternarAnadir();
    expect(componente.mostrarAnadir()).toBe(true);

    componente.empezarEdicion(arroz);
    componente.cancelarEdicion();
    expect(componente.editandoId()).toBeNull();

    componente.empezarEdicion(arroz);
    componente.edicionUnidad.set('');
    componente.guardarEdicion();
    expect(componente.errorAccion()).toBe('Indica cantidad y unidad, o deja las dos vacías.');
    expect(despensa.actualizar).not.toHaveBeenCalled();

    despensa.actualizar.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    componente.edicionUnidad.set('g');
    componente.guardarEdicion();
    expect(despensa.actualizar).toHaveBeenCalledWith(20, { cantidad: 250, unidad: 'g' });
    expect(componente.errorAccion()).toBe('No se pudo guardar el cambio.');

    despensa.quitar.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    componente.quitar(20);
    expect(componente.errorAccion()).toBe('No se pudo quitar el ingrediente.');
    expect(componente.items()).toEqual([arroz, sal]);

    reiniciar();

    componente.anadir();
    expect(despensa.anadir, 'sin ingrediente elegido').not.toHaveBeenCalled();

    componente.elegir({ id: 30, nombre: 'setas' });
    componente.nuevaCantidad.set('200');
    componente.anadir();
    expect(componente.errorAccion(), 'cantidad sin unidad').toBe('Indica cantidad y unidad, o deja las dos vacías.');
    expect(despensa.anadir, 'cantidad sin unidad').not.toHaveBeenCalled();

    componente.empezarEdicion(sal);
    expect(componente.edicionCantidad(), 'sal sin cantidad').toBe('');
    expect(componente.edicionUnidad(), 'sal sin unidad').toBe('');

    componente.cancelarEdicion();
    componente.guardarEdicion();
    expect(despensa.actualizar, 'sin edición abierta').not.toHaveBeenCalled();
  }, 15_000);
  describe('plantilla', () => {
    const receta = (id: number, faltan: number) => ({
      id, titulo: `Receta ${id}`, imagen_url: id === 1 ? '/r1.webp' : null, tiempo_preparacion_min: id === 2 ? null : 20,
      dificultad: 'facil', valoracion_media: '4', num_resenas: 1, kcal_racion: 300, tieneTodo: faltan === 0, tiene: [20],
      cobertura: 50, faltan: Array.from({ length: faltan }, (_, i) => ({ ingredienteId: 60 + i, nombre: `falta ${i}`, cantidad: 1, unidad: 'g' })),
    });

    it('muestra la despensa (parte 1 de 2)', () => {
      for (const [_caso, preparar, textos] of [
        ['con recetas', (c: Despensa) => {
          c.editandoId.set(20);
          c.mostrarAnadir.set(true);
          c.sugerencias.set([{ id: 30, nombre: 'setas' }]);
          c.recetas.set([receta(1, 0), receta(2, 4), receta(3, 1), receta(4, 1), receta(5, 1), receta(6, 1)] as never);
          c.anadidasALaCompra.set([2]);
          c.anadiendoId.set(3);
          c.mensajeCompra.set('Añadido a la lista');
        }, ['Tienes todo', 'Receta 1', 'Receta 2', 'falta 2', 'sal', 'setas', 'Añadido a la lista']],
        ['vacía', (c: Despensa) => {
          c.items.set([]);
          c.mostrarAnadir.set(true);
          c.elegido.set({ id: 30, nombre: 'setas' });
          c.errorAccion.set('No se pudo guardar');
        }, ['Tu despensa está vacía.', 'Añade ingredientes a tu despensa', 'setas', 'No se pudo guardar']],
      ] as const) {
        reiniciar();

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          providers: [
            provideRouter([]),
            provideHttpClient(),
            provideHttpClientTesting(),
            { provide: DespensaService, useValue: despensa },
            { provide: IngredientesService, useValue: ingredientes },
          ],
        });
        const fixture = TestBed.createComponent(Despensa);
        fixture.detectChanges();
        preparar(fixture.componentInstance);
        fixture.detectChanges();

        const contenido = (fixture.nativeElement as HTMLElement).textContent;
        for (const texto of textos) {
          expect(contenido).toContain(texto);
        }
      }
    }, 15_000);

    it('muestra la despensa (parte 2 de 2)', () => {
      for (const [_caso, preparar, textos] of [
        ['con errores', (c: Despensa) => {
          c.errorCarga.set('No se pudo cargar tu despensa.');
          c.errorRecetas.set('No se pudieron cargar las recetas.');
        }, ['No se pudo cargar tu despensa.', 'No se pudieron cargar las recetas.']],
        ['sin recetas', (c: Despensa) => c.recetas.set([]), ['Ninguna receta usa todavía', 'arroz']],
      ] as const) {
        reiniciar();

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          providers: [
            provideRouter([]),
            provideHttpClient(),
            provideHttpClientTesting(),
            { provide: DespensaService, useValue: despensa },
            { provide: IngredientesService, useValue: ingredientes },
          ],
        });
        const fixture = TestBed.createComponent(Despensa);
        fixture.detectChanges();
        preparar(fixture.componentInstance);
        fixture.detectChanges();

        const contenido = (fixture.nativeElement as HTMLElement).textContent;
        for (const texto of textos) {
          expect(contenido).toContain(texto);
        }
      }
    }, 15_000);
  });
});
