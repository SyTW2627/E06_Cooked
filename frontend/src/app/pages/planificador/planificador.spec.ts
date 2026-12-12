import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Planificador } from './planificador';
import { PlanificadorService } from '../../services/planificador.service';
import { RecetaResumen } from '../../models/catalogo';
import { Franja, ItemLista, PlatoMenu, Propuesta } from '../../models/planificador';

const FECHA = '2026-12-07';
const FRANJAS: Franja[] = ['comida', 'cena'];

const receta = (id: number) => ({
    id,
    titulo: `Receta ${id}`,
    imagen_url: null,
    tiempo_preparacion_min: 10,
});

const plato = (dia: number, franja: Franja, id: number, completado = false) =>
    ({ dia, franja, completado, receta: receta(id) }) as unknown as PlatoMenu;

const menu = (platos: PlatoMenu[] = [], numPersonas = 1) => ({
    fecha_inicio: FECHA,
    num_personas: numPersonas,
    platos,
});

const item = (id: number, extra: Record<string, unknown> = {}) =>
    ({
        id,
        ingrediente_id: id * 10,
        nombre: `Ingrediente ${id}`,
        cantidad: 1,
        unidad: 'g',
        comprado: false,
        ...extra,
    }) as unknown as ItemLista;

const propuesta = (id: number) =>
    ({ ...receta(id), aprovecha_despensa: false }) as unknown as Propuesta;

const listaCon = (items: ItemLista[]) => ({ fecha_inicio: FECHA, items });

const semanaLlena = () => {
    const platos: PlatoMenu[] = [];
    let id = 1;
    for (let dia = 1; dia <= 7; dia++) {
        for (const franja of FRANJAS) {
            platos.push(plato(dia, franja, id++));
        }
    }
    return platos;
};

function crearServicio() {
    return {
        obtenerMenu: vi.fn(),
        guardarMenu: vi.fn(),
        obtenerPropuestas: vi.fn(),
        obtenerLista: vi.fn(),
        generarLista: vi.fn(),
        actualizarItem: vi.fn(),
        quitarItem: vi.fn(),
        completarPlato: vi.fn(),
        completarSemana: vi.fn(),
    };
}

describe('Planificador', () => {
    let servicio: ReturnType<typeof crearServicio>;

    const crear = () => TestBed.runInInjectionContext(() => new Planificador());

    function iniciar(platos: PlatoMenu[] = [], personas = 1): Planificador {
        servicio.obtenerMenu.mockReturnValue(of(menu(platos, personas)));
        const componente = crear();
        componente.ngOnInit();
        servicio.obtenerPropuestas.mockClear();
        servicio.obtenerLista.mockClear();
        return componente;
    }

    function fijarHoy(anio: number, mes: number, dia: number) {
        vi.setSystemTime(new Date(anio, mes, dia, 12));
    }

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        fijarHoy(2026, 11, 9);

        servicio = crearServicio();
        servicio.obtenerMenu.mockReturnValue(of(menu()));
        servicio.obtenerLista.mockReturnValue(of(listaCon([])));
        servicio.obtenerPropuestas.mockReturnValue(of([]));

        vi.spyOn(window, 'confirm').mockReturnValue(true);
        vi.spyOn(window, 'print').mockImplementation(() => {});

        TestBed.configureTestingModule({
            providers: [{ provide: PlanificadorService, useValue: servicio }],
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    describe('ngOnInit y fechas', () => {
        it.each([
            [new Date(2026, 11, 7, 12), '2026-12-07'],
            [new Date(2026, 11, 9, 12), '2026-12-07'],
            [new Date(2026, 11, 13, 12), '2026-12-07'],
            [new Date(2027, 0, 3, 12), '2026-12-28'],
        ])('en %s empieza en el lunes %s', (hoy, esperado) => {
            vi.setSystemTime(hoy);
            const componente = crear();

            componente.ngOnInit();

            expect(componente.fechaInicio()).toBe(esperado);
            expect(servicio.obtenerMenu).toHaveBeenCalledWith(esperado);
        });

        it('carga el menú y lo aplica', () => {
            const componente = iniciar([plato(1, 'comida', 1)], 3);

            expect(componente.numPersonas()).toBe(3);
            expect(componente.platos()).toHaveLength(1);
            expect(componente.hayCambios()).toBe(false);
            expect(componente.cargando()).toBe(false);
            expect(componente.error()).toBe('');
        });

        it('al aplicar un menú también pide propuestas y la lista', () => {
            servicio.obtenerMenu.mockReturnValue(of(menu()));
            const componente = crear();

            componente.ngOnInit();

            expect(servicio.obtenerPropuestas).toHaveBeenCalled();
            expect(servicio.obtenerLista).toHaveBeenCalledWith(FECHA);
        });

        it('muestra un error si no se puede cargar el menú', () => {
            servicio.obtenerMenu.mockReturnValue(throwError(() => new Error('fallo')));
            const componente = crear();

            componente.ngOnInit();

            expect(componente.error()).toBe('No se pudo cargar el planificador');
            expect(componente.cargando()).toBe(false);
        });

        it('ignora la respuesta de una semana que ya no es la actual', () => {
            const primera = new Subject<unknown>();
            const segunda = new Subject<unknown>();
            servicio.obtenerMenu.mockReturnValueOnce(primera).mockReturnValueOnce(segunda);
            const componente = crear();

            componente.ngOnInit();
            componente.cambiarSemana(7);
            primera.next(menu([plato(1, 'comida', 1)]));

            expect(componente.platos()).toEqual([]);
            expect(componente.cargando()).toBe(true);

            segunda.next(menu([plato(2, 'cena', 2)], 3));

            expect(componente.platos()).toHaveLength(1);
            expect(componente.numPersonas()).toBe(3);
            expect(componente.cargando()).toBe(false);
        });

        it('el error de una semana anterior no se muestra', () => {
            const primera = new Subject<unknown>();
            servicio.obtenerMenu.mockReturnValueOnce(primera);
            const componente = crear();

            componente.ngOnInit();
            componente.cambiarSemana(7);
            primera.error(new Error('fallo'));

            expect(componente.error()).toBe('');
        });
    });

    describe('señales calculadas', () => {
        it('rangoSemana está vacío antes de cargar y da el rango de la semana después', () => {
            const componente = crear();
            expect(componente.rangoSemana()).toBe('');

            componente.ngOnInit();

            expect(componente.rangoSemana()).toMatch(/^7\b.*–.*13\b/);
        });

        it('esSemanaActual es true en la semana de hoy y false en otra', () => {
            const componente = iniciar();
            expect(componente.esSemanaActual()).toBe(true);

            componente.cambiarSemana(7);

            expect(componente.esSemanaActual()).toBe(false);
        });

        it('huecosLibres devuelve los 14 huecos ordenados en una semana vacía', () => {
            const componente = iniciar();
            const libres = componente.huecosLibres();

            expect(libres).toHaveLength(14);
            expect(libres[0]).toEqual({ dia: 1, franja: 'comida' });
            expect(libres[1]).toEqual({ dia: 1, franja: 'cena' });
            expect(libres[2]).toEqual({ dia: 2, franja: 'comida' });
            expect(libres[13]).toEqual({ dia: 7, franja: 'cena' });
        });

        it('huecosLibres excluye los huecos ocupados', () => {
            const componente = iniciar([plato(1, 'comida', 1)]);

            expect(componente.huecosLibres()).toHaveLength(13);
            expect(componente.huecosLibres()[0]).toEqual({ dia: 1, franja: 'cena' });
        });

        it('totalPlatos y platosPendientes distinguen los completados', () => {
            const componente = iniciar([
                plato(1, 'comida', 1),
                plato(1, 'cena', 2, true),
                plato(2, 'comida', 3),
            ]);

            expect(componente.totalPlatos()).toBe(3);
            expect(componente.platosPendientes()).toBe(2);
        });

        it('itemsVisibles enseña 6 y todos con verTodo', () => {
            const componente = iniciar();
            componente.lista.set(Array.from({ length: 8 }, (_, i) => item(i + 1)));

            expect(componente.itemsVisibles()).toHaveLength(6);

            componente.verTodo.set(true);

            expect(componente.itemsVisibles()).toHaveLength(8);
        });

        it('platoEn devuelve el plato del hueco o undefined', () => {
            const componente = iniciar([plato(2, 'cena', 5)]);

            expect(componente.platoEn(2, 'cena')?.receta.id).toBe(5);
            expect(componente.platoEn(2, 'comida')).toBeUndefined();
        });
    });

    describe('navegación entre semanas', () => {
        it('cambiarSemana avanza y retrocede 7 días y carga el menú', () => {
            const componente = iniciar();

            componente.cambiarSemana(7);
            expect(componente.fechaInicio()).toBe('2026-12-14');
            expect(servicio.obtenerMenu).toHaveBeenLastCalledWith('2026-12-14');

            componente.cambiarSemana(-14);
            expect(componente.fechaInicio()).toBe('2026-11-30');
        });

        it('cambiarSemana cruza el cambio de año', () => {
            vi.setSystemTime(new Date(2027, 0, 3, 12));
            const componente = iniciar();

            componente.cambiarSemana(7);

            expect(componente.fechaInicio()).toBe('2027-01-04');
        });

        it('no cambia de semana si hay cambios y el usuario no confirma', () => {
            const componente = iniciar();
            componente.hayCambios.set(true);
            vi.mocked(window.confirm).mockReturnValue(false);

            componente.cambiarSemana(7);

            expect(window.confirm).toHaveBeenCalledOnce();
            expect(componente.fechaInicio()).toBe(FECHA);
        });

        it('cambia de semana si hay cambios y el usuario confirma', () => {
            const componente = iniciar();
            componente.hayCambios.set(true);

            componente.cambiarSemana(7);

            expect(componente.fechaInicio()).toBe('2026-12-14');
        });

        it('no pide confirmación si no hay cambios', () => {
            const componente = iniciar();

            componente.cambiarSemana(7);

            expect(window.confirm).not.toHaveBeenCalled();
        });

        it('irAEstaSemana no hace nada si ya está en la semana actual', () => {
            const componente = iniciar();
            servicio.obtenerMenu.mockClear();

            componente.irAEstaSemana();

            expect(servicio.obtenerMenu).not.toHaveBeenCalled();
        });

        it('irAEstaSemana vuelve a la semana actual desde otra', () => {
            const componente = iniciar();
            componente.cambiarSemana(14);

            componente.irAEstaSemana();

            expect(componente.fechaInicio()).toBe(FECHA);
        });

        it('irAEstaSemana respeta la confirmación de descarte', () => {
            const componente = iniciar();
            componente.cambiarSemana(14);
            componente.hayCambios.set(true);
            vi.mocked(window.confirm).mockReturnValue(false);

            componente.irAEstaSemana();

            expect(componente.fechaInicio()).toBe('2026-12-21');
        });
    });

    describe('guardar', () => {
        it('envía las personas y los platos con el formato de la API', () => {
            const componente = iniciar([plato(1, 'comida', 5)], 2);
            servicio.guardarMenu.mockReturnValue(of(menu([plato(1, 'comida', 5)], 2)));

            componente.guardar();

            expect(servicio.guardarMenu).toHaveBeenCalledExactlyOnceWith(FECHA, {
                num_personas: 2,
                platos: [{ dia: 1, franja: 'comida', receta_id: 5, completado: false }],
            });
        });

        it('al guardar bien aplica el menú, avisa y ejecuta el callback', () => {
            const componente = iniciar();
            componente.hayCambios.set(true);
            servicio.guardarMenu.mockReturnValue(of(menu([plato(3, 'cena', 8)], 4)));
            const despues = vi.fn();

            componente.guardar(despues);

            expect(componente.guardando()).toBe(false);
            expect(componente.hayCambios()).toBe(false);
            expect(componente.numPersonas()).toBe(4);
            expect(componente.mensaje()).toBe('Menú guardado');
            expect(despues).toHaveBeenCalledOnce();
        });

        it('si falla muestra el error y no ejecuta el callback', () => {
            const componente = iniciar();
            servicio.guardarMenu.mockReturnValue(throwError(() => new Error('fallo')));
            const despues = vi.fn();

            componente.guardar(despues);

            expect(componente.errorGuardado()).toBe('No se pudo guardar el menú');
            expect(componente.guardando()).toBe(false);
            expect(despues).not.toHaveBeenCalled();
        });

        it('ignora la respuesta si el usuario ya cambió de semana', () => {
            const componente = iniciar();
            const subject = new Subject<unknown>();
            servicio.guardarMenu.mockReturnValue(subject);
            const despues = vi.fn();

            componente.guardar(despues);
            componente.cambiarSemana(7);
            subject.next(menu([plato(1, 'comida', 1)]));

            expect(componente.guardando()).toBe(false);
            expect(componente.mensaje()).toBe('');
            expect(despues).not.toHaveBeenCalled();
        });
    });

    describe('edición de la semana', () => {
        it('cambiarPersonas suma o resta y marca cambios', () => {
            const componente = iniciar();

            componente.cambiarPersonas(1);

            expect(componente.numPersonas()).toBe(2);
            expect(componente.hayCambios()).toBe(true);
            expect(componente.listaDesactualizada()).toBe(true);
        });

        it('cambiarPersonas no baja de 1 ni sube de 20', () => {
            const componente = iniciar();
            componente.cambiarPersonas(-1);
            expect(componente.numPersonas()).toBe(1);
            expect(componente.hayCambios()).toBe(false);

            const otro = iniciar([], 20);
            otro.cambiarPersonas(1);
            expect(otro.numPersonas()).toBe(20);
            expect(otro.hayCambios()).toBe(false);
        });

        it('cambiarPersonas refresca las propuestas solo con la despensa activada', () => {
            const componente = iniciar();
            componente.cambiarPersonas(1);
            expect(servicio.obtenerPropuestas).not.toHaveBeenCalled();

            componente.priorizarDespensa.set(true);
            componente.cambiarPersonas(1);

            expect(servicio.obtenerPropuestas).toHaveBeenCalledWith(
                expect.objectContaining({ personas: 3, priorizarDespensa: true })
            );
        });

        it('abrirSelector y cerrarSelector gestionan el hueco', () => {
            const componente = iniciar();

            componente.abrirSelector(2, 'cena');
            expect(componente.hueco()).toEqual({ dia: 2, franja: 'cena' });

            componente.cerrarSelector();
            expect(componente.hueco()).toBeNull();
        });

        it('colocarReceta pone la receta en el hueco abierto y cierra el selector', () => {
            const componente = iniciar();
            componente.abrirSelector(2, 'cena');

            componente.colocarReceta(receta(9) as unknown as RecetaResumen);

            expect(componente.platoEn(2, 'cena')).toEqual({
                dia: 2,
                franja: 'cena',
                completado: false,
                receta: receta(9),
            });
            expect(componente.hueco()).toBeNull();
            expect(componente.hayCambios()).toBe(true);
            expect(servicio.obtenerPropuestas).toHaveBeenCalledWith(
                expect.objectContaining({ excluir: [9] })
            );
        });

        it('colocarReceta sustituye el plato que hubiera en el hueco', () => {
            const componente = iniciar([plato(2, 'cena', 1)]);
            componente.abrirSelector(2, 'cena');

            componente.colocarReceta(receta(9) as unknown as RecetaResumen);

            expect(componente.platos()).toHaveLength(1);
            expect(componente.platoEn(2, 'cena')?.receta.id).toBe(9);
        });

        it('colocarReceta no hace nada si no hay hueco abierto', () => {
            const componente = iniciar();

            componente.colocarReceta(receta(9) as unknown as RecetaResumen);

            expect(componente.platos()).toEqual([]);
            expect(componente.hayCambios()).toBe(false);
        });

        it('quitarPlato elimina solo el plato de ese hueco', () => {
            const componente = iniciar([plato(1, 'comida', 1), plato(1, 'cena', 2)]);

            componente.quitarPlato(1, 'comida');

            expect(componente.platos()).toHaveLength(1);
            expect(componente.platoEn(1, 'cena')?.receta.id).toBe(2);
            expect(componente.hayCambios()).toBe(true);
        });

        it('quitarTodos no hace nada si no hay platos', () => {
            const componente = iniciar();

            componente.quitarTodos();

            expect(window.confirm).not.toHaveBeenCalled();
            expect(componente.hayCambios()).toBe(false);
        });

        it('quitarTodos no quita nada si el usuario no confirma', () => {
            const componente = iniciar([plato(1, 'comida', 1)]);
            vi.mocked(window.confirm).mockReturnValue(false);

            componente.quitarTodos();

            expect(componente.platos()).toHaveLength(1);
            expect(componente.hayCambios()).toBe(false);
        });

        it('quitarTodos vacía la semana, cierra el menú y marca cambios', () => {
            const componente = iniciar([plato(1, 'comida', 1), plato(2, 'cena', 2)]);
            componente.menuAbierto.set('1-comida');

            componente.quitarTodos();

            expect(window.confirm).toHaveBeenCalledWith(
                expect.stringContaining('Se quitarán las 2 recetas de esta semana')
            );
            expect(componente.platos()).toEqual([]);
            expect(componente.menuAbierto()).toBeNull();
            expect(componente.hayCambios()).toBe(true);
        });

        it('quitarTodos usa el texto en singular con un solo plato', () => {
            const componente = iniciar([plato(1, 'comida', 1)]);

            componente.quitarTodos();

            expect(window.confirm).toHaveBeenCalledWith(
                expect.stringContaining('Se quitará la receta de esta semana')
            );
        });
    });

    describe('menú «⋯»', () => {
        it('alternarMenu abre, cierra y cambia de hueco', () => {
            const componente = iniciar();

            componente.alternarMenu(1, 'comida');
            expect(componente.esMenuAbierto(1, 'comida')).toBe(true);
            expect(componente.esMenuAbierto(1, 'cena')).toBe(false);

            componente.alternarMenu(1, 'cena');
            expect(componente.esMenuAbierto(1, 'comida')).toBe(false);
            expect(componente.esMenuAbierto(1, 'cena')).toBe(true);

            componente.alternarMenu(1, 'cena');
            expect(componente.menuAbierto()).toBeNull();
        });

        it('cerrarMenu cierra el menú abierto', () => {
            const componente = iniciar();
            componente.menuAbierto.set('3-cena');

            componente.cerrarMenu();

            expect(componente.menuAbierto()).toBeNull();
        });
    });

    describe('completarPlato', () => {
        const resultado = (actualizados = 1, agotados = 1) => ({
            menu: menu([plato(1, 'comida', 1, true)]),
            despensa: { actualizados, agotados },
        });

        it('completa el hueco, aplica el menú y avisa del resultado', () => {
            const componente = iniciar([plato(1, 'comida', 1)]);
            servicio.completarPlato.mockReturnValue(of(resultado()));
            componente.menuAbierto.set('1-comida');

            componente.completarPlato(1, 'comida');

            expect(servicio.completarPlato).toHaveBeenCalledExactlyOnceWith(FECHA, 1, 'comida');
            expect(componente.menuAbierto()).toBeNull();
            expect(componente.platos()[0].completado).toBe(true);
            expect(componente.completando()).toBe(false);
            expect(componente.listaDesactualizada()).toBe(true);
            expect(componente.mensaje()).toBe(
                'Receta completada. Despensa: 1 ingrediente actualizado, 1 agotado.'
            );
            expect(servicio.obtenerLista).toHaveBeenCalled();
        });

        it.each([
            [0, 0, 'No ha cambiado nada en tu despensa.'],
            [2, 0, 'Despensa: 2 ingredientes actualizados.'],
            [0, 1, 'Despensa: 1 agotado.'],
            [0, 3, 'Despensa: 3 agotados.'],
            [1, 2, 'Despensa: 1 ingrediente actualizado, 2 agotados.'],
        ])('con %i actualizados y %i agotados dice «%s»', (actualizados, agotados, texto) => {
            const componente = iniciar([plato(1, 'comida', 1)]);
            servicio.completarPlato.mockReturnValue(of(resultado(actualizados, agotados)));

            componente.completarPlato(1, 'comida');

            expect(componente.mensaje()).toBe(`Receta completada. ${texto}`);
        });

        it('si hay cambios sin guardar los guarda antes de completar', () => {
            const componente = iniciar();
            componente.platos.set([plato(1, 'comida', 1)]);
            componente.hayCambios.set(true);
            servicio.guardarMenu.mockReturnValue(of(menu([plato(1, 'comida', 1)])));
            servicio.completarPlato.mockReturnValue(of(resultado()));

            componente.completarPlato(1, 'comida');

            expect(servicio.guardarMenu).toHaveBeenCalledOnce();
            expect(servicio.completarPlato).toHaveBeenCalledOnce();
            expect(servicio.guardarMenu.mock.invocationCallOrder[0]).toBeLessThan(
                servicio.completarPlato.mock.invocationCallOrder[0]
            );
        });

        it('si falla el guardado previo no completa', () => {
            const componente = iniciar();
            componente.hayCambios.set(true);
            servicio.guardarMenu.mockReturnValue(throwError(() => new Error('fallo')));

            componente.completarPlato(1, 'comida');

            expect(servicio.completarPlato).not.toHaveBeenCalled();
            expect(componente.errorGuardado()).toBe('No se pudo guardar el menú');
            expect(componente.completando()).toBe(false);
        });

        it('con un 404 pide guardar el menú antes', () => {
            const componente = iniciar();
            servicio.completarPlato.mockReturnValue(throwError(() => ({ status: 404 })));

            componente.completarPlato(1, 'comida');

            expect(componente.errorGuardado()).toBe('Guarda el menú antes de completarlo.');
            expect(componente.completando()).toBe(false);
        });

        it('con otro error muestra el mensaje genérico', () => {
            const componente = iniciar();
            servicio.completarPlato.mockReturnValue(throwError(() => ({ status: 500 })));

            componente.completarPlato(1, 'comida');

            expect(componente.errorGuardado()).toBe('No se pudo completar. Inténtalo de nuevo.');
        });

        it('no lanza otra petición si ya se está completando', () => {
            const componente = iniciar();
            componente.completando.set(true);

            componente.completarPlato(1, 'comida');

            expect(servicio.completarPlato).not.toHaveBeenCalled();
        });

        it('ignora la respuesta si el usuario cambió de semana', () => {
            const componente = iniciar([plato(1, 'comida', 1)]);
            const subject = new Subject<unknown>();
            servicio.completarPlato.mockReturnValue(subject);

            componente.completarPlato(1, 'comida');
            servicio.obtenerMenu.mockReturnValue(of(menu()));
            componente.cambiarSemana(7);
            subject.next(resultado());

            expect(componente.completando()).toBe(false);
            expect(componente.platos()).toEqual([]);
            expect(componente.mensaje()).toBe('');
        });
    });

    describe('completarSemana', () => {
        const resultado = {
            menu: menu([plato(1, 'comida', 1, true), plato(1, 'cena', 2, true)]),
            despensa: { actualizados: 2, agotados: 0 },
        };

        it('no hace nada si no hay platos pendientes', () => {
            const componente = iniciar([plato(1, 'comida', 1, true)]);

            componente.completarSemana();

            expect(window.confirm).not.toHaveBeenCalled();
            expect(servicio.completarSemana).not.toHaveBeenCalled();
        });

        it('no hace nada si ya se está completando', () => {
            const componente = iniciar([plato(1, 'comida', 1)]);
            componente.completando.set(true);

            componente.completarSemana();

            expect(window.confirm).not.toHaveBeenCalled();
            expect(servicio.completarSemana).not.toHaveBeenCalled();
        });

        it('no completa si el usuario no confirma', () => {
            const componente = iniciar([plato(1, 'comida', 1)]);
            vi.mocked(window.confirm).mockReturnValue(false);

            componente.completarSemana();

            expect(servicio.completarSemana).not.toHaveBeenCalled();
        });

        it('pregunta con el número de recetas pendientes', () => {
            const una = iniciar([plato(1, 'comida', 1), plato(1, 'cena', 2, true)]);
            servicio.completarSemana.mockReturnValue(of(resultado));
            una.completarSemana();
            expect(window.confirm).toHaveBeenLastCalledWith(
                expect.stringContaining('Se marcarán 1 receta')
            );

            const dos = iniciar([plato(1, 'comida', 1), plato(1, 'cena', 2)]);
            dos.completarSemana();
            expect(window.confirm).toHaveBeenLastCalledWith(
                expect.stringContaining('Se marcarán 2 recetas')
            );
        });

        it('completa la semana y muestra el resultado', () => {
            const componente = iniciar([plato(1, 'comida', 1), plato(1, 'cena', 2)]);
            servicio.completarSemana.mockReturnValue(of(resultado));

            componente.completarSemana();

            expect(servicio.completarSemana).toHaveBeenCalledExactlyOnceWith(FECHA);
            expect(componente.platosPendientes()).toBe(0);
            expect(componente.mensaje()).toBe(
                'Semana completada. Despensa: 2 ingredientes actualizados.'
            );
            expect(componente.listaDesactualizada()).toBe(true);
        });
    });

    describe('propuestas', () => {
        it('cambiarDespensa alterna el interruptor y refresca', () => {
            const componente = iniciar();

            componente.cambiarDespensa();

            expect(componente.priorizarDespensa()).toBe(true);
            expect(servicio.obtenerPropuestas).toHaveBeenCalledWith(
                expect.objectContaining({ priorizarDespensa: true })
            );

            componente.cambiarDespensa();

            expect(componente.priorizarDespensa()).toBe(false);
        });

        it('refrescarPropuestas pide 3 sin repetir recetas ya usadas', () => {
            const componente = iniciar([plato(1, 'comida', 5), plato(2, 'cena', 5)], 3);
            componente.priorizarDespensa.set(true);

            componente.refrescarPropuestas();

            expect(servicio.obtenerPropuestas).toHaveBeenCalledWith({
                limite: 3,
                personas: 3,
                excluir: [5],
                priorizarDespensa: true,
            });
        });

        it('guarda las propuestas recibidas', () => {
            const componente = iniciar();
            servicio.obtenerPropuestas.mockReturnValue(of([propuesta(1), propuesta(2)]));

            componente.refrescarPropuestas();

            expect(componente.propuestas()).toHaveLength(2);
            expect(componente.cargandoPropuestas()).toBe(false);
        });

        it('no pide propuestas si no quedan huecos libres', () => {
            const componente = iniciar(semanaLlena());
            componente.propuestas.set([propuesta(1)]);

            componente.refrescarPropuestas();

            expect(servicio.obtenerPropuestas).not.toHaveBeenCalled();
            expect(componente.propuestas()).toEqual([]);
            expect(componente.cargandoPropuestas()).toBe(false);
        });

        it('si falla deja las propuestas vacías', () => {
            const componente = iniciar();
            componente.propuestas.set([propuesta(1)]);
            servicio.obtenerPropuestas.mockReturnValue(throwError(() => new Error('fallo')));

            componente.refrescarPropuestas();

            expect(componente.propuestas()).toEqual([]);
            expect(componente.cargandoPropuestas()).toBe(false);
        });

        it('solo vale la respuesta de la última petición', () => {
            const componente = iniciar();
            const primera = new Subject<unknown>();
            const segunda = new Subject<unknown>();
            servicio.obtenerPropuestas.mockReturnValueOnce(primera).mockReturnValueOnce(segunda);

            componente.refrescarPropuestas();
            componente.refrescarPropuestas();
            primera.next([propuesta(1)]);

            expect(componente.propuestas()).toEqual([]);
            expect(componente.cargandoPropuestas()).toBe(true);

            segunda.next([propuesta(2)]);

            expect(componente.propuestas()).toHaveLength(1);
            expect(componente.propuestas()[0].id).toBe(2);
            expect(componente.cargandoPropuestas()).toBe(false);
        });

        it('anadirPropuesta la coloca en el primer hueco libre', () => {
            const componente = iniciar([plato(1, 'comida', 1)]);

            componente.anadirPropuesta(propuesta(7));

            expect(componente.platoEn(1, 'cena')?.receta.id).toBe(7);
            expect(componente.hayCambios()).toBe(true);
        });

        it('anadirPropuesta no hace nada si no hay huecos libres', () => {
            const componente = iniciar(semanaLlena());

            componente.anadirPropuesta(propuesta(99));

            expect(componente.platos()).toHaveLength(14);
            expect(componente.hayCambios()).toBe(false);
        });
    });

    describe('sugerirMenu', () => {
        it('avisa si no quedan huecos libres', () => {
            const componente = iniciar(semanaLlena());

            componente.sugerirMenu();

            expect(componente.mensaje()).toBe('No quedan huecos libres en esta semana.');
            expect(servicio.obtenerPropuestas).not.toHaveBeenCalled();
        });

        it('pide tantas propuestas como huecos libres', () => {
            const componente = iniciar([plato(1, 'comida', 1)]);

            componente.sugerirMenu();

            expect(servicio.obtenerPropuestas).toHaveBeenNthCalledWith(1, {
                limite: 13,
                personas: 1,
                excluir: [1],
                priorizarDespensa: false,
            });
        });

        it('rellena los huecos libres en orden sin tocar lo ya elegido', () => {
            const componente = iniciar(semanaLlena().slice(0, 12));
            servicio.obtenerPropuestas.mockReturnValue(of([propuesta(101), propuesta(102)]));

            componente.sugerirMenu();

            expect(componente.platoEn(7, 'comida')?.receta.id).toBe(101);
            expect(componente.platoEn(7, 'cena')?.receta.id).toBe(102);
            expect(componente.platoEn(1, 'comida')?.receta.id).toBe(1);
            expect(componente.platos()).toHaveLength(14);
            expect(componente.hayCambios()).toBe(true);
            expect(componente.sugiriendo()).toBe(false);
            expect(componente.mensaje()).toBe('Menú sugerido. Revísalo y guarda los cambios.');
        });

        it('avisa si hay menos propuestas que huecos', () => {
            const componente = iniciar();
            servicio.obtenerPropuestas.mockReturnValue(of([propuesta(101), propuesta(102)]));

            componente.sugerirMenu();

            expect(componente.platos()).toHaveLength(2);
            expect(componente.mensaje()).toBe(
                'Solo se han encontrado 2 propuestas. Revisa el menú y guarda los cambios.'
            );
        });

        it('sin propuestas y sin despensa lo dice', () => {
            const componente = iniciar();
            servicio.obtenerPropuestas.mockReturnValue(of([]));

            componente.sugerirMenu();

            expect(componente.mensaje()).toBe('No hay propuestas disponibles por ahora.');
            expect(componente.hayCambios()).toBe(false);
        });

        it('sin propuestas y con despensa lo dice', () => {
            const componente = iniciar();
            componente.priorizarDespensa.set(true);
            servicio.obtenerPropuestas.mockReturnValue(of([]));

            componente.sugerirMenu();

            expect(componente.mensaje()).toBe('Ninguna receta aprovecha tu despensa por ahora.');
        });

        it('si falla muestra el error', () => {
            const componente = iniciar();
            servicio.obtenerPropuestas.mockReturnValue(throwError(() => new Error('fallo')));

            componente.sugerirMenu();

            expect(componente.errorGuardado()).toBe('No se pudieron obtener propuestas');
            expect(componente.sugiriendo()).toBe(false);
        });

        it('ignora la respuesta si el usuario cambió de semana', () => {
            const componente = iniciar();
            const subject = new Subject<unknown>();
            servicio.obtenerPropuestas.mockReturnValueOnce(subject);

            componente.sugerirMenu();
            componente.cambiarSemana(7);
            subject.next([propuesta(101)]);

            expect(componente.sugiriendo()).toBe(false);
            expect(componente.platos()).toEqual([]);
        });
    });

    describe('lista de la compra', () => {
        it('cargarLista guarda los items y marca la lista como generada', () => {
            const componente = iniciar();
            servicio.obtenerLista.mockReturnValue(of(listaCon([item(1)])));

            componente.cargarLista();

            expect(componente.lista()).toHaveLength(1);
            expect(componente.listaGenerada()).toBe(true);
        });

        it('cargarLista desmarca generada si no hay items ni platos', () => {
            const componente = iniciar();
            componente.listaGenerada.set(true);

            componente.cargarLista();

            expect(componente.listaGenerada()).toBe(false);
        });

        it('cargarLista mantiene generada si no hay items pero sí platos', () => {
            const componente = iniciar([plato(1, 'comida', 1)]);
            componente.listaGenerada.set(true);

            componente.cargarLista();

            expect(componente.listaGenerada()).toBe(true);
        });

        it('cargarLista muestra un error si falla', () => {
            const componente = iniciar();
            componente.lista.set([item(1)]);
            servicio.obtenerLista.mockReturnValue(throwError(() => new Error('fallo')));

            componente.cargarLista();

            expect(componente.lista()).toEqual([]);
            expect(componente.errorLista()).toBe('No se pudo cargar tu lista de la compra.');
        });

        it('cargarLista solo hace caso a la última petición', () => {
            const componente = iniciar();
            const primera = new Subject<unknown>();
            const segunda = new Subject<unknown>();
            servicio.obtenerLista.mockReturnValueOnce(primera).mockReturnValueOnce(segunda);

            componente.cargarLista();
            componente.cargarLista();
            primera.next(listaCon([item(1)]));

            expect(componente.lista()).toEqual([]);

            segunda.next(listaCon([item(2)]));

            expect(componente.lista()).toHaveLength(1);
            expect(componente.lista()[0].id).toBe(2);
        });

        describe('generarLista', () => {
            it('no hace nada si no hay platos pendientes', () => {
                const componente = iniciar([plato(1, 'comida', 1, true)]);

                componente.generarLista();

                expect(servicio.generarLista).not.toHaveBeenCalled();
            });

            it('no hace nada si ya se está generando', () => {
                const componente = iniciar([plato(1, 'comida', 1)]);
                componente.generandoLista.set(true);

                componente.generarLista();

                expect(servicio.generarLista).not.toHaveBeenCalled();
            });

            it('genera la lista con la opción de despensa elegida', () => {
                const componente = iniciar([plato(1, 'comida', 1)]);
                componente.usarDespensa.set(false);
                componente.listaDesactualizada.set(true);
                componente.verTodo.set(true);
                servicio.generarLista.mockReturnValue(of(listaCon([item(1), item(2)])));

                componente.generarLista();

                expect(servicio.generarLista).toHaveBeenCalledExactlyOnceWith(FECHA, false);
                expect(componente.lista()).toHaveLength(2);
                expect(componente.listaGenerada()).toBe(true);
                expect(componente.listaDesactualizada()).toBe(false);
                expect(componente.verTodo()).toBe(false);
                expect(componente.generandoLista()).toBe(false);
            });

            it('pide confirmación si hay productos comprados y no genera si se rechaza', () => {
                const componente = iniciar([plato(1, 'comida', 1)]);
                componente.lista.set([item(1, { comprado: true })]);
                vi.mocked(window.confirm).mockReturnValue(false);

                componente.generarLista();

                expect(window.confirm).toHaveBeenCalledOnce();
                expect(servicio.generarLista).not.toHaveBeenCalled();
            });

            it('genera si se confirma perder las marcas de comprado', () => {
                const componente = iniciar([plato(1, 'comida', 1)]);
                componente.lista.set([item(1, { comprado: true })]);
                servicio.generarLista.mockReturnValue(of(listaCon([item(1)])));

                componente.generarLista();

                expect(servicio.generarLista).toHaveBeenCalledOnce();
            });

            it('no pide confirmación si no hay productos comprados', () => {
                const componente = iniciar([plato(1, 'comida', 1)]);
                componente.lista.set([item(1)]);
                servicio.generarLista.mockReturnValue(of(listaCon([item(1)])));

                componente.generarLista();

                expect(window.confirm).not.toHaveBeenCalled();
            });

            it('guarda antes los cambios pendientes y luego genera', () => {
                const componente = iniciar([plato(1, 'comida', 1)]);
                componente.hayCambios.set(true);
                servicio.guardarMenu.mockReturnValue(of(menu([plato(1, 'comida', 1)])));
                servicio.generarLista.mockReturnValue(of(listaCon([item(1)])));

                componente.generarLista();

                expect(servicio.guardarMenu).toHaveBeenCalledOnce();
                expect(servicio.generarLista).toHaveBeenCalledOnce();
                expect(servicio.guardarMenu.mock.invocationCallOrder[0]).toBeLessThan(
                    servicio.generarLista.mock.invocationCallOrder[0]
                );
            });

            it('si falla el guardado previo no genera la lista', () => {
                const componente = iniciar([plato(1, 'comida', 1)]);
                componente.hayCambios.set(true);
                servicio.guardarMenu.mockReturnValue(throwError(() => new Error('fallo')));

                componente.generarLista();

                expect(servicio.generarLista).not.toHaveBeenCalled();
            });

            it('muestra un error si falla la generación', () => {
                const componente = iniciar([plato(1, 'comida', 1)]);
                servicio.generarLista.mockReturnValue(throwError(() => new Error('fallo')));

                componente.generarLista();

                expect(componente.errorLista()).toBe('No se pudo generar la lista de la compra');
                expect(componente.generandoLista()).toBe(false);
            });
        });

        describe('textoCantidad', () => {
            it('dice «Al gusto» si no hay cantidad', () => {
                const componente = iniciar();

                expect(componente.textoCantidad(item(1, { cantidad: null, unidad: null }))).toBe('Al gusto');
            });

            it('une cantidad y unidad', () => {
                const componente = iniciar();

                expect(componente.textoCantidad(item(1, { cantidad: 200, unidad: 'g' }))).toBe('200 g');
            });

            it('usa la coma decimal y limita a 2 decimales', () => {
                const componente = iniciar();

                expect(componente.textoCantidad(item(1, { cantidad: 2.5, unidad: 'kg' }))).toBe('2,5 kg');
                expect(componente.textoCantidad(item(1, { cantidad: 1.234, unidad: 'l' }))).toBe('1,23 l');
            });

            it('muestra solo el número si no hay unidad', () => {
                const componente = iniciar();

                expect(componente.textoCantidad(item(1, { cantidad: 2, unidad: null }))).toBe('2');
            });
        });

        describe('alternarComprado', () => {
            it('marca al instante y luego aplica el orden que manda el servidor', () => {
                const componente = iniciar();
                componente.lista.set([item(1), item(2)]);
                const subject = new Subject<unknown>();
                servicio.actualizarItem.mockReturnValue(subject);

                componente.alternarComprado(componente.lista()[0]);

                expect(componente.lista()[0].comprado).toBe(true);
                expect(servicio.actualizarItem).toHaveBeenCalledWith(FECHA, 1, { comprado: true });

                subject.next(listaCon([item(2), item(1, { comprado: true })]));

                expect(componente.lista().map((i) => i.id)).toEqual([2, 1]);
            });

            it('desmarca un producto comprado', () => {
                const componente = iniciar();
                componente.lista.set([item(1, { comprado: true })]);
                servicio.actualizarItem.mockReturnValue(of(listaCon([item(1)])));

                componente.alternarComprado(componente.lista()[0]);

                expect(servicio.actualizarItem).toHaveBeenCalledWith(FECHA, 1, { comprado: false });
            });

            it('revierte el cambio y avisa si falla', () => {
                const componente = iniciar();
                componente.lista.set([item(1)]);
                servicio.actualizarItem.mockReturnValue(throwError(() => new Error('fallo')));

                componente.alternarComprado(componente.lista()[0]);

                expect(componente.lista()[0].comprado).toBe(false);
                expect(componente.errorLista()).toBe('No se pudo actualizar el producto');
            });
        });

        describe('cantidad de un producto', () => {
            const preparar = () => {
                const componente = iniciar();
                componente.lista.set([item(1, { cantidad: 2 })]);
                servicio.actualizarItem.mockReturnValue(of(listaCon([item(1, { cantidad: 2.5 })])));
                return componente;
            };

            it('editarCantidad activa la edición solo si hay cantidad', () => {
                const componente = iniciar();

                componente.editarCantidad(item(1, { cantidad: null }));
                expect(componente.editandoId()).toBeNull();

                componente.editarCantidad(item(1, { cantidad: 2 }));
                expect(componente.editandoId()).toBe(1);
            });

            it('guardarCantidad envía el número aceptando la coma decimal', () => {
                const componente = preparar();
                componente.editarCantidad(componente.lista()[0]);

                componente.guardarCantidad(componente.lista()[0], '2,5');

                expect(servicio.actualizarItem).toHaveBeenCalledExactlyOnceWith(FECHA, 1, { cantidad: 2.5 });
                expect(componente.editandoId()).toBeNull();
                expect(componente.lista()[0].cantidad).toBe(2.5);
            });

            it('guardarCantidad solo vale la primera vez (Enter y pérdida de foco)', () => {
                const componente = preparar();
                const original = componente.lista()[0];
                componente.editarCantidad(original);

                componente.guardarCantidad(original, '2,5');
                componente.guardarCantidad(original, '2,5');

                expect(servicio.actualizarItem).toHaveBeenCalledOnce();
            });

            it('guardarCantidad no hace nada si no se estaba editando ese producto', () => {
                const componente = preparar();

                componente.guardarCantidad(componente.lista()[0], '3');

                expect(servicio.actualizarItem).not.toHaveBeenCalled();
            });

            it.each(['abc', '', '0', '-1', '100000000'])(
                'guardarCantidad rechaza «%s» sin llamar al servicio',
                (texto) => {
                    const componente = preparar();
                    componente.editarCantidad(componente.lista()[0]);

                    componente.guardarCantidad(componente.lista()[0], texto);

                    expect(servicio.actualizarItem).not.toHaveBeenCalled();
                    expect(componente.editandoId()).toBeNull();
                }
            );

            it('guardarCantidad no llama al servicio si la cantidad no ha cambiado', () => {
                const componente = preparar();
                componente.editarCantidad(componente.lista()[0]);

                componente.guardarCantidad(componente.lista()[0], '2');

                expect(servicio.actualizarItem).not.toHaveBeenCalled();
            });

            it('guardarCantidad muestra un error si falla', () => {
                const componente = preparar();
                servicio.actualizarItem.mockReturnValue(throwError(() => new Error('fallo')));
                componente.editarCantidad(componente.lista()[0]);

                componente.guardarCantidad(componente.lista()[0], '3');

                expect(componente.errorLista()).toBe('No se pudo cambiar la cantidad');
            });
        });

        describe('quitarItem', () => {
            it('quita el producto y aplica la lista recibida', () => {
                const componente = iniciar();
                componente.lista.set([item(1), item(2)]);
                servicio.quitarItem.mockReturnValue(of(listaCon([item(2)])));

                componente.quitarItem(componente.lista()[0]);

                expect(servicio.quitarItem).toHaveBeenCalledExactlyOnceWith(FECHA, 1);
                expect(componente.lista().map((i) => i.id)).toEqual([2]);
            });

            it('muestra un error si falla', () => {
                const componente = iniciar();
                componente.lista.set([item(1)]);
                servicio.quitarItem.mockReturnValue(throwError(() => new Error('fallo')));

                componente.quitarItem(componente.lista()[0]);

                expect(componente.errorLista()).toBe('No se pudo quitar el producto');
                expect(componente.lista()).toHaveLength(1);
            });
        });
    });

    describe('impresión', () => {
        it('fechaHoy da la fecha en español', () => {
            const componente = iniciar();

            expect(componente.fechaHoy()).toBe('9 de diciembre de 2026');
        });

        it('imprimirLista no hace nada si la lista está vacía', () => {
            const componente = iniciar();

            componente.imprimirLista();

            expect(window.print).not.toHaveBeenCalled();
        });

        it('imprimirLista cambia el título durante la impresión y lo restaura después', () => {
            const componente = iniciar();
            componente.lista.set([item(1)]);
            document.title = 'Cooked';
            let tituloDuranteImpresion = '';
            vi.mocked(window.print).mockImplementation(() => {
                tituloDuranteImpresion = document.title;
            });

            componente.imprimirLista();

            expect(window.print).toHaveBeenCalledOnce();
            expect(tituloDuranteImpresion).toBe(`lista-compra-${FECHA}`);

            window.dispatchEvent(new Event('afterprint'));

            expect(document.title).toBe('Cooked');
        });
    });
    describe('plantilla', () => {
        it.each([
            ['semana llena', (c: Planificador) => {
                c.platos.set(semanaLlena().map((p, i) =>
                    i === 0 ? { ...p, completado: true, receta: { ...p.receta, imagen_url: '/r1.webp' } } : p));
                c.lista.set([1, 2, 3, 4, 5, 6, 7].map(id => item(id, id === 2 ? { cantidad: null } : {})));
                c.editandoId.set(3);
                c.listaDesactualizada.set(true);
                c.alternarMenu(2, 'comida');
            }, ['Receta 1', '✓ Completada', 'Ingrediente 6', 'Ver lista completa', 'Has cambiado el menú', 'Completar']],
            ['semana con huecos', (c: Planificador) => {
                c.fechaInicio.set('2026-12-14');
                c.platos.set([plato(1, 'comida', 1)]);
                c.propuestas.set([{ ...propuesta(5), imagen_url: '/p5.webp' }, propuesta(6)]);
                c.hayCambios.set(true);
                c.mensaje.set('Menú guardado');
                c.errorGuardado.set('No se pudo guardar');
                c.errorLista.set('Lista no disponible');
                c.abrirSelector(1, 'cena');
            }, ['Receta 5', 'Receta 6', 'Añadir cena', 'Menú guardado', 'No se pudo guardar', 'Lista no disponible']],
            ['semana completada', (c: Planificador) => {
                c.platos.set([plato(1, 'comida', 1, true)]);
                c.usarDespensa.set(false);
            }, ['Has completado todas las recetas de esta semana.']],
        ] as const)('muestra %s', (_caso, preparar, textos) => {
            TestBed.configureTestingModule({
                providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
            });
            const fixture = TestBed.createComponent(Planificador);
            fixture.detectChanges();
            preparar(fixture.componentInstance);
            fixture.detectChanges();

            const contenido = (fixture.nativeElement as HTMLElement).textContent;
            for (const texto of textos) {
                expect(contenido).toContain(texto);
            }
        });
    });
});