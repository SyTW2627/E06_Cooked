import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { NEVER, Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Home } from './home';
import { RecetasService } from '../../services/recetas.service';
import { AuthService } from '../../services/auth.service';
import { RecomendacionesService } from '../../services/recomendaciones.services';
import { DespensaService } from '../../services/despensa.service';
import { PreparacionesService } from '../../services/preparaciones.service';
import { PlanificadorService } from '../../services/planificador.service';

const HOY = '2026-12-04';
const LUNES = '2026-11-30';
const CLAVE_INVITADO = 'receta_del_dia_invitado';
const FILTROS_CATALOGO = { q: '', categorias: [], tiempoMax: '', pagina: 1 };

const ingrediente = (id: number) => ({
  ingredienteId: id,
  nombre: `ingrediente ${id}`,
  cantidad: null,
  unidad: null,
});

const receta = (id: number) => ({ id, titulo: `Receta ${id}` });

const resumen = (id: number) => ({ id });

const plato = (dia: number, franja: string, id = 1) => ({
  dia,
  franja,
  completado: false,
  receta: { id, titulo: `Receta ${id}`, imagen_url: null, tiempo_preparacion_min: 10 },
});

describe('Home', () => {
  const recetas = { listar: vi.fn(), obtener: vi.fn() };
  const recomendaciones = { obtener: vi.fn() };
  const auth = { sesionActiva: vi.fn(), usuarioActual: vi.fn(), logout: vi.fn() };
  const despensa = { listar: vi.fn(), quitar: vi.fn() };
  const preparaciones = { listarPendientes: vi.fn() };
  const planificador = { obtenerMenu: vi.fn() };
  const router = { navigate: vi.fn() };

  function crearComponente() {
    TestBed.configureTestingModule({
      providers: [
        { provide: RecetasService, useValue: recetas },
        { provide: RecomendacionesService, useValue: recomendaciones },
        { provide: AuthService, useValue: auth },
        { provide: DespensaService, useValue: despensa },
        { provide: Router, useValue: router },
        { provide: PreparacionesService, useValue: preparaciones },
        { provide: PlanificadorService, useValue: planificador },
      ],
    });
    const componente = TestBed.runInInjectionContext(() => new Home());
    componente.ngOnInit();
    return componente;
  }

  const prepararPrueba = () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 4, 12));

    vi.resetAllMocks();
    TestBed.resetTestingModule();
    localStorage.clear();


    recetas.listar.mockReturnValue(of({ items: [], total: 0 }));
    recomendaciones.obtener.mockReturnValue(of([]));
    auth.sesionActiva.mockReturnValue(true);
    auth.usuarioActual.mockReturnValue(undefined);
    despensa.listar.mockReturnValue(of([]));
    preparaciones.listarPendientes.mockReturnValue(of({ preparaciones: [] }));
    planificador.obtenerMenu.mockReturnValue(of({ platos: [] }));
  };
  beforeEach(prepararPrueba);

  const limpiar = () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  };
  afterEach(limpiar);

  function reiniciar() {
    limpiar();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    prepararPrueba();
  }

  describe('datos básicos', () => {
    it('sin usuario se muestra como Invitado, con usuario muestra su nombre visible, conSesion refleja la sesión activa, onVerReceta navega al detalle de la receta y onFavoritoCambiado registra el cambio', () => {
      {
        const componente = crearComponente();

        expect(componente.nombreUsuario).toBe('Invitado');
      }

      reiniciar();

      {
        auth.usuarioActual.mockReturnValue({ id: 7, nombre_visible: 'Joel' });

        const componente = crearComponente();

        expect(componente.nombreUsuario).toBe('Joel');
      }

      reiniciar();

      expect(crearComponente().conSesion()).toBe(true);

      TestBed.resetTestingModule();
      auth.sesionActiva.mockReturnValue(false);

      expect(crearComponente().conSesion()).toBe(false);

      reiniciar();

      {
        const componente = crearComponente();

        componente.onVerReceta(12);

        expect(router.navigate).toHaveBeenCalledExactlyOnceWith(['/recetas', 12]);
      }

      reiniciar();

      {
        const registro = vi.spyOn(console, 'log').mockImplementation(() => {});
        const componente = crearComponente();
        const evento = { id: 3, favorita: true };

        componente.onFavoritoCambiado(evento);

        expect(registro).toHaveBeenCalledWith('Favorito cambiado:', evento);
      }
    }, 15_000);
  });

  describe('día actual de la semana', () => {
    it('en el día actual es', () => {
      for (const [hoy, esperado] of [
        [new Date(2026, 11, 7, 12), 1],
        [new Date(2026, 11, 4, 12), 5],
        [new Date(2026, 11, 13, 12), 7],
      ] satisfies [Date, number][]) {
        reiniciar();

        vi.setSystemTime(hoy);

        const componente = crearComponente();

        expect(componente.diaActual).toBe(esperado);
      }
    }, 15_000);
  });

  describe('De tu despensa a tu plato', () => {
    it('sin sesión no pide la despensa, con sesión carga la despensa y con 8 ingredientes muestra 6 chips y "+2", con 6 ingredientes o menos no muestra "+N", queda cargando mientras espera la despensa y quitar llama al servicio y lo saca de la lista', () => {
      {
        auth.sesionActiva.mockReturnValue(false);

        const componente = crearComponente();

        expect(despensa.listar).not.toHaveBeenCalled();
        expect(componente.conSesion()).toBe(false);
        expect(componente.despensa()).toEqual([]);
      }

      reiniciar();

      {
        const ocho = [1, 2, 3, 4, 5, 6, 7, 8].map(ingrediente);
        despensa.listar.mockReturnValue(of(ocho));

        const componente = crearComponente();

        expect(componente.cargandoDespensa()).toBe(false);
        expect(componente.chipsDespensa()).toEqual(ocho.slice(0, 6));
        expect(componente.despensaRestantes()).toBe(2);
      }

      reiniciar();

      {
        const tres = [1, 2, 3].map(ingrediente);
        despensa.listar.mockReturnValue(of(tres));

        const componente = crearComponente();

        expect(componente.chipsDespensa()).toEqual(tres);
        expect(componente.despensaRestantes()).toBe(0);
      }

      reiniciar();

      {
        despensa.listar.mockReturnValue(NEVER);

        const componente = crearComponente();

        expect(componente.cargandoDespensa()).toBe(true);
      }

      reiniciar();

      {
        despensa.listar.mockReturnValue(of([ingrediente(1), ingrediente(2)]));
        despensa.quitar.mockReturnValue(of(undefined));
        const componente = crearComponente();

        componente.quitarDeDespensa(1);

        expect(despensa.quitar).toHaveBeenCalledWith(1);
        expect(componente.despensa()).toEqual([ingrediente(2)]);
      }
    }, 15_000);

    it('si falla cargar la despensa, deja de cargar y muestra el error y si falla quitar, la lista no cambia y muestra el error hasta la siguiente acción correcta', () => {
      {
        despensa.listar.mockReturnValue(throwError(() => new Error('500')));

        const componente = crearComponente();

        expect(componente.cargandoDespensa()).toBe(false);
        expect(componente.errorDespensa()).toBe('No se ha podido cargar tu despensa.');
      }

      reiniciar();

      {
        despensa.listar.mockReturnValue(of([ingrediente(1), ingrediente(2)]));
        despensa.quitar.mockReturnValue(throwError(() => new Error('500')));
        const componente = crearComponente();

        componente.quitarDeDespensa(1);

        expect(componente.despensa()).toEqual([ingrediente(1), ingrediente(2)]);
        expect(componente.errorDespensa()).toBe('No se ha podido actualizar tu despensa.');

        despensa.quitar.mockReturnValue(of(undefined));
        componente.quitarDeDespensa(1);

        expect(componente.errorDespensa()).toBe('');
      }
    }, 15_000);
  });

  describe('preparación pendiente', () => {
    const pendiente = { id: 1, titulo: 'Crepes' };

    it('sin sesión no la pide y no hay nada que mostrar, con sesión muestra la primera preparación pendiente, sin preparaciones pendientes no hay nada que mostrar, queda cargando mientras espera la respuesta y no lanza otra petición si ya se está cargando', () => {
      {
        auth.sesionActiva.mockReturnValue(false);

        const componente = crearComponente();

        expect(preparaciones.listarPendientes).not.toHaveBeenCalled();
        expect(componente.preparacionPendiente()).toBeNull();
        expect(componente.preparacionVisible()).toBeNull();
      }

      reiniciar();

      {
        preparaciones.listarPendientes.mockReturnValue(
          of({ preparaciones: [pendiente, { id: 2, titulo: 'Tortilla' }] })
        );

        const componente = crearComponente();

        expect(componente.preparacionPendiente()).toEqual(pendiente);
        expect(componente.preparacionVisible()).toEqual(pendiente);
        expect(componente.cargandoPreparacion()).toBe(false);
        expect(componente.errorPreparacion()).toBe('');
      }

      reiniciar();

      {
        const componente = crearComponente();

        expect(componente.preparacionPendiente()).toBeNull();
        expect(componente.preparacionVisible()).toBeNull();
      }

      reiniciar();

      {
        preparaciones.listarPendientes.mockReturnValue(NEVER);

        const componente = crearComponente();

        expect(componente.cargandoPreparacion()).toBe(true);
      }

      reiniciar();

      {
        preparaciones.listarPendientes.mockReturnValue(NEVER);
        const componente = crearComponente();

        componente.cargarPreparacionPendiente();

        expect(preparaciones.listarPendientes).toHaveBeenCalledOnce();
      }
    }, 15_000);

    it('ignora la respuesta si la sesión se cerró mientras llegaba, con un 401 cierra la sesión y no muestra error, con otro error muestra el mensaje y no cierra la sesión y al recargar limpia el error y el fallo de imagen anteriores', () => {
      {
        const respuesta = new Subject<unknown>();
        preparaciones.listarPendientes.mockReturnValue(respuesta);
        const componente = crearComponente();

        auth.sesionActiva.mockReturnValue(false);
        respuesta.next({ preparaciones: [pendiente] });
        respuesta.complete();

        expect(componente.preparacionPendiente()).toBeNull();
        expect(componente.cargandoPreparacion()).toBe(false);
      }

      reiniciar();

      {
        preparaciones.listarPendientes.mockReturnValue(throwError(() => ({ status: 401 })));

        const componente = crearComponente();

        expect(auth.logout).toHaveBeenCalledOnce();
        expect(componente.errorPreparacion()).toBe('');
        expect(componente.cargandoPreparacion()).toBe(false);
      }

      reiniciar();

      {
        preparaciones.listarPendientes.mockReturnValue(throwError(() => ({ status: 500 })));

        const componente = crearComponente();

        expect(auth.logout).not.toHaveBeenCalled();
        expect(componente.errorPreparacion()).toBe('No se pudo cargar tu preparación pendiente.');
        expect(componente.cargandoPreparacion()).toBe(false);
      }

      reiniciar();

      {
        preparaciones.listarPendientes.mockReturnValue(throwError(() => ({ status: 500 })));
        const componente = crearComponente();
        componente.imagenPreparacionFallida.set(true);
        preparaciones.listarPendientes.mockReturnValue(of({ preparaciones: [pendiente] }));

        componente.cargarPreparacionPendiente();

        expect(componente.errorPreparacion()).toBe('');
        expect(componente.imagenPreparacionFallida()).toBe(false);
        expect(componente.preparacionPendiente()).toEqual(pendiente);
      }
    }, 15_000);
  });

  describe('Tu semana, a tu gusto', () => {
    it('sin sesión no pide el menú, con sesión pide el menú del lunes de la semana actual, queda cargando mientras espera el menú, si falla muestra el error y deja de cargar y al recargar limpia el error anterior', () => {
      {
        auth.sesionActiva.mockReturnValue(false);

        const componente = crearComponente();

        expect(planificador.obtenerMenu).not.toHaveBeenCalled();
        expect(componente.platosSemana()).toEqual([]);
        expect(componente.cargandoSemana()).toBe(false);
      }

      reiniciar();

      {
        const platos = [plato(1, 'comida', 1), plato(2, 'cena', 2)];
        planificador.obtenerMenu.mockReturnValue(of({ platos }));

        const componente = crearComponente();

        expect(planificador.obtenerMenu).toHaveBeenCalledExactlyOnceWith(LUNES);
        expect(componente.platosSemana()).toEqual(platos);
        expect(componente.cargandoSemana()).toBe(false);
        expect(componente.errorSemana()).toBe('');
      }

      reiniciar();

      {
        planificador.obtenerMenu.mockReturnValue(NEVER);

        const componente = crearComponente();

        expect(componente.cargandoSemana()).toBe(true);
      }

      reiniciar();

      {
        planificador.obtenerMenu.mockReturnValue(throwError(() => new Error('500')));

        const componente = crearComponente();

        expect(componente.errorSemana()).toBe('No se pudo cargar tu semana.');
        expect(componente.cargandoSemana()).toBe(false);
        expect(componente.platosSemana()).toEqual([]);
      }

      reiniciar();

      {
        planificador.obtenerMenu.mockReturnValue(throwError(() => new Error('500')));
        const componente = crearComponente();
        planificador.obtenerMenu.mockReturnValue(of({ platos: [plato(1, 'comida')] }));

        componente.cargarSemana();

        expect(componente.errorSemana()).toBe('');
        expect(componente.platosSemana()).toHaveLength(1);
      }
    }, 15_000);

    it('empieza en comida y alternarFranja cambia entre comida y cena, diasMenu da un elemento por día con el plato de la franja elegida y diasMenu deja todos los días vacíos si no hay platos', () => {
      {
        const componente = crearComponente();

        expect(componente.franjaSemana()).toBe('comida');
        expect(componente.etiquetaFranja()).toBe('Comida');

        componente.alternarFranja();
        expect(componente.franjaSemana()).toBe('cena');
        expect(componente.etiquetaFranja()).toBe('Cena');

        componente.alternarFranja();
        expect(componente.franjaSemana()).toBe('comida');
      }

      reiniciar();

      {
        planificador.obtenerMenu.mockReturnValue(
          of({ platos: [plato(1, 'comida', 1), plato(1, 'cena', 2), plato(3, 'cena', 3)] })
        );
        const componente = crearComponente();

        expect(componente.diasMenu().map((d) => d.nombre)).toEqual([
          'LUN',
          'MAR',
          'MIÉ',
          'JUE',
          'VIE',
          'SAB',
          'DOM',
        ]);
        expect(componente.diasMenu().map((d) => d.numero)).toEqual([1, 2, 3, 4, 5, 6, 7]);
        expect(componente.diasMenu().map((d) => d.plato?.receta.id)).toEqual([
          1,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
        ]);

        componente.alternarFranja();

        expect(componente.diasMenu().map((d) => d.plato?.receta.id)).toEqual([
          2,
          undefined,
          3,
          undefined,
          undefined,
          undefined,
          undefined,
        ]);
      }

      reiniciar();

      {
        const componente = crearComponente();

        expect(componente.diasMenu()).toHaveLength(7);
        expect(componente.diasMenu().every((d) => d.plato === undefined)).toBe(true);
      }
    }, 15_000);
  });

  describe('receta del día', () => {
    it('sin sesión elige entre las primeras recetas del catálogo, con sesión elige entre las mejores recomendaciones, con sesión y sin recomendaciones usa el catálogo y con sesión y fallo en las recomendaciones usa el catálogo', () => {
      {
        auth.sesionActiva.mockReturnValue(false);
        recetas.listar.mockReturnValue(
          of({ items: [resumen(11), resumen(12), resumen(13)], total: 3 })
        );
        recetas.obtener.mockReturnValue(of(receta(12)));

        const componente = crearComponente();

        expect(recomendaciones.obtener).not.toHaveBeenCalled();
        expect(recetas.listar).toHaveBeenCalledWith(FILTROS_CATALOGO);
        expect(recetas.obtener).toHaveBeenCalledExactlyOnceWith(12);
        expect(componente.recetaDelDia()).toEqual(receta(12));
        expect(componente.cargandoRecetaDelDia()).toBe(false);
      }

      reiniciar();

      {
        recomendaciones.obtener.mockReturnValue(of([{ recetaId: 5 }, { recetaId: 6 }]));
        recetas.obtener.mockReturnValue(of(receta(6)));

        const componente = crearComponente();

        expect(recomendaciones.obtener).toHaveBeenCalledExactlyOnceWith({ limite: 6 });
        expect(recetas.listar).not.toHaveBeenCalled();
        expect(recetas.obtener).toHaveBeenCalledExactlyOnceWith(6);
        expect(componente.recetaDelDia()).toEqual(receta(6));
      }

      reiniciar();

      {
        recomendaciones.obtener.mockReturnValue(of([]));
        recetas.listar.mockReturnValue(of({ items: [resumen(11), resumen(12)], total: 2 }));
        recetas.obtener.mockReturnValue(of(receta(12)));

        const componente = crearComponente();

        expect(recetas.obtener).toHaveBeenCalledExactlyOnceWith(12);
        expect(componente.recetaDelDia()).toEqual(receta(12));
      }

      reiniciar();

      {
        recomendaciones.obtener.mockReturnValue(throwError(() => new Error('500')));
        recetas.listar.mockReturnValue(of({ items: [resumen(11)], total: 1 }));
        recetas.obtener.mockReturnValue(of(receta(11)));

        const componente = crearComponente();

        expect(recetas.obtener).toHaveBeenCalledExactlyOnceWith(11);
        expect(componente.recetaDelDia()).toEqual(receta(11));
      }
    }, 15_000);

    it('del catálogo solo considera las 6 primeras recetas, queda cargando mientras espera la receta, sin ninguna candidata no hay receta ni se guarda nada, guarda la elección del día para el invitado y guarda la elección con la clave del usuario autenticado', () => {
      auth.sesionActiva.mockReturnValue(false);
      recetas.listar.mockReturnValue(
        of({ items: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(resumen), total: 10 })
      );
      recetas.obtener.mockReturnValue(of(receta(2)));

      crearComponente();

      expect(recetas.obtener).toHaveBeenCalledExactlyOnceWith(2);

      reiniciar();

      {
        auth.sesionActiva.mockReturnValue(false);
        recetas.listar.mockReturnValue(of({ items: [resumen(11)], total: 1 }));
        recetas.obtener.mockReturnValue(NEVER);

        const componente = crearComponente();

        expect(componente.cargandoRecetaDelDia()).toBe(true);
      }

      reiniciar();

      {
        const componente = crearComponente();

        expect(recetas.obtener).not.toHaveBeenCalled();
        expect(componente.recetaDelDia()).toBeNull();
        expect(componente.cargandoRecetaDelDia()).toBe(false);
        expect(localStorage.getItem(CLAVE_INVITADO)).toBeNull();
      }

      reiniciar();

      auth.sesionActiva.mockReturnValue(false);
      recetas.listar.mockReturnValue(of({ items: [resumen(11), resumen(12)], total: 2 }));
      recetas.obtener.mockReturnValue(of(receta(12)));

      crearComponente();

      expect(JSON.parse(localStorage.getItem(CLAVE_INVITADO) ?? 'null')).toEqual({
        dia: HOY,
        id: 12,
      });

      reiniciar();

      auth.usuarioActual.mockReturnValue({ id: 7, nombre_visible: 'Joel' });
      recomendaciones.obtener.mockReturnValue(of([{ recetaId: 5 }]));
      recetas.obtener.mockReturnValue(of(receta(5)));

      crearComponente();

      expect(JSON.parse(localStorage.getItem('receta_del_dia_7') ?? 'null')).toEqual({
        dia: HOY,
        id: 5,
      });
      expect(localStorage.getItem(CLAVE_INVITADO)).toBeNull();
    }, 15_000);

    it('si ya hay una receta guardada de hoy la reutiliza sin buscar candidatas y si la guardada es de otro día elige una nueva y la sobrescribe', () => {
      {
        localStorage.setItem(CLAVE_INVITADO, JSON.stringify({ dia: HOY, id: 99 }));
        auth.sesionActiva.mockReturnValue(false);
        recetas.obtener.mockReturnValue(of(receta(99)));

        const componente = crearComponente();

        expect(recetas.listar).not.toHaveBeenCalled();
        expect(recomendaciones.obtener).not.toHaveBeenCalled();
        expect(recetas.obtener).toHaveBeenCalledExactlyOnceWith(99);
        expect(componente.recetaDelDia()).toEqual(receta(99));
      }

      reiniciar();

      {
        localStorage.setItem(CLAVE_INVITADO, JSON.stringify({ dia: '2026-12-03', id: 99 }));
        auth.sesionActiva.mockReturnValue(false);
        recetas.listar.mockReturnValue(of({ items: [resumen(11)], total: 1 }));
        recetas.obtener.mockReturnValue(of(receta(11)));

        const componente = crearComponente();

        expect(recetas.obtener).toHaveBeenCalledExactlyOnceWith(11);
        expect(componente.recetaDelDia()).toEqual(receta(11));
        expect(JSON.parse(localStorage.getItem(CLAVE_INVITADO) ?? 'null')).toEqual({
          dia: HOY,
          id: 11,
        });
      }
    }, 15_000);

    it('ignora una receta guardada inválida', () => {
      for (const guardada of [
        'no es json',
        'null',
        JSON.stringify({ dia: 5, id: 1 }),
        JSON.stringify({ dia: HOY, id: '1' }),
        JSON.stringify({ dia: HOY, id: 1.5 }),
      ]) {
        reiniciar();

        localStorage.setItem(CLAVE_INVITADO, guardada);
        auth.sesionActiva.mockReturnValue(false);
        recetas.listar.mockReturnValue(of({ items: [resumen(11)], total: 1 }));
        recetas.obtener.mockReturnValue(of(receta(11)));

        const componente = crearComponente();

        expect(recetas.obtener).toHaveBeenCalledExactlyOnceWith(11);
        expect(componente.recetaDelDia()).toEqual(receta(11));
      }
    }, 15_000);

    it('si la receta guardada ya no existe elige otra, si falla al pedir una receta recién elegida deja de cargar sin reintentar y si no se puede guardar en el navegador avisa y sigue mostrando la receta', () => {
      {
        localStorage.setItem(CLAVE_INVITADO, JSON.stringify({ dia: HOY, id: 99 }));
        auth.sesionActiva.mockReturnValue(false);
        recetas.listar.mockReturnValue(of({ items: [resumen(11)], total: 1 }));
        recetas.obtener
          .mockReturnValueOnce(throwError(() => new Error('404')))
          .mockReturnValueOnce(of(receta(11)));

        const componente = crearComponente();

        expect(recetas.obtener).toHaveBeenCalledTimes(2);
        expect(recetas.obtener).toHaveBeenNthCalledWith(1, 99);
        expect(recetas.obtener).toHaveBeenNthCalledWith(2, 11);
        expect(componente.recetaDelDia()).toEqual(receta(11));
        expect(componente.cargandoRecetaDelDia()).toBe(false);
        expect(JSON.parse(localStorage.getItem(CLAVE_INVITADO) ?? 'null')).toEqual({
          dia: HOY,
          id: 11,
        });
      }

      reiniciar();

      {
        auth.sesionActiva.mockReturnValue(false);
        recetas.listar.mockReturnValue(of({ items: [resumen(11)], total: 1 }));
        recetas.obtener.mockReturnValue(throwError(() => new Error('500')));

        const componente = crearComponente();

        expect(recetas.obtener).toHaveBeenCalledOnce();
        expect(componente.recetaDelDia()).toBeNull();
        expect(componente.cargandoRecetaDelDia()).toBe(false);
      }

      reiniciar();

      {
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
          throw new Error('almacenamiento lleno');
        });
        const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
        auth.sesionActiva.mockReturnValue(false);
        recetas.listar.mockReturnValue(of({ items: [resumen(11)], total: 1 }));
        recetas.obtener.mockReturnValue(of(receta(11)));

        const componente = crearComponente();

        expect(aviso).toHaveBeenCalledWith('No se pudo guardar la receta del día', expect.any(Error));
        expect(componente.recetaDelDia()).toEqual(receta(11));
      }
    }, 15_000);
  });
  describe('plantilla', () => {
    const recetaDelDia = {
      id: 7, titulo: 'Gazpacho', descripcion: null, imagen_url: null, raciones: 2, tiempo_preparacion_min: 15,
      dificultad: 'facil', valoracion_media: 4, num_resenas: 2, creado_en: HOY, autor: { id: 1, nombre_visible: 'Ana', avatar_url: null },
      ingredientes: [], pasos: [], categorias: [], nutricion: { por_racion: {} },
    };

    it('muestra la portada', () => {
      for (const [_caso, sesion, preparar, textos] of [
        ['con datos', true, (c: Home) => {
          c.recetaDelDia.set(recetaDelDia as never);
          c.despensa.set(Array.from({ length: 8 }, (_, i) => ingrediente(i + 1)));
          c.platosSemana.set([plato(1, 'comida'), { ...plato(5, 'comida', 2), receta: { ...plato(5, 'comida', 2).receta, imagen_url: '/r2.webp' } }] as never);
          c.preparacionPendiente.set({
            id: 3, receta_id: 7, titulo: 'Lentejas guisadas', imagen_url: null, raciones: 4, estado: 'pausada',
            paso_actual: 2, actualizado_en: HOY, total_pasos: 5, pasos_completados: 2,
          });
        }, ['Gazpacho', 'ingrediente 6', 'Receta 1', 'Receta 2', 'Lentejas guisadas', 'Pausada · 4 raciones', '2 de 5']],
        ['sin sesión', false, (c: Home) => c.cargandoRecetaDelDia.set(false),
          ['No hay receta disponible por ahora.', 'Para ver tu despensa', 'Para ver tu semana', '¿Cocinamos paso a paso?']],
        ['con errores', true, (c: Home) => {
          c.errorDespensa.set('Despensa no disponible');
          c.errorSemana.set('Semana no disponible');
          c.errorPreparacion.set('Preparación no disponible');
        }, ['Despensa no disponible', 'Semana no disponible', 'Preparación no disponible']],
      ] as const) {
        reiniciar();

        auth.sesionActiva.mockReturnValue(sesion);
        TestBed.configureTestingModule({
          providers: [
            provideRouter([]),
            provideHttpClient(),
            provideHttpClientTesting(),
            { provide: RecetasService, useValue: recetas },
            { provide: RecomendacionesService, useValue: recomendaciones },
            { provide: AuthService, useValue: auth },
            { provide: DespensaService, useValue: despensa },
            { provide: PreparacionesService, useValue: preparaciones },
            { provide: PlanificadorService, useValue: planificador },
          ],
        });
        const fixture = TestBed.createComponent(Home);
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