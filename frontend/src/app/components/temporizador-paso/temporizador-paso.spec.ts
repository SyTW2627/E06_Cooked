import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TemporizadorPaso } from './temporizador-paso';
import { TemporizadoresService } from '../../services/temporizadores.service';
import { Temporizador } from '../../models/temporizador';

describe('TemporizadorPaso', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('consulta, inicia, cuenta, amplía, pausa, avisa del final y gestiona los errores', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date', 'performance'] });
    const inicio = Date.now();
    const sonido = { start: vi.fn() };
    const audio = {
      state: 'running', currentTime: 0, destination: {},
      resume: vi.fn(() => Promise.resolve()), close: vi.fn(() => Promise.resolve()),
      createOscillator: () => ({ frequency: {}, connect: vi.fn(), start: sonido.start, stop: vi.fn(), disconnect: vi.fn() }),
      createGain: () => ({ gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() }),
    };
    vi.stubGlobal('AudioContext', function () { return audio; });

    const respuesta = (estado: Temporizador['estado'] | null, restantes = 120) => of({
      servidor_ahora: new Date(Date.now()).toISOString(),
      temporizador: estado && {
        paso_id: 54, duracion_segundos: 120, restantes_segundos: restantes, estado, actualizado_en: '',
        termina_en: estado === 'en_marcha' ? new Date(Date.now() + restantes * 1000).toISOString() : null,
      },
    });
    const servicio = { obtener: vi.fn(), iniciar: vi.fn(), pausar: vi.fn(), ampliar: vi.fn() };
    servicio.obtener.mockReturnValueOnce(respuesta(null));

    TestBed.configureTestingModule({ providers: [{ provide: TemporizadoresService, useValue: servicio }] });
    const fixture = TestBed.createComponent(TemporizadorPaso);
    const t = fixture.componentInstance;
    const bloqueos: boolean[] = [];
    t.bloqueado.subscribe(valor => bloqueos.push(valor));
    const texto = () => (fixture.detectChanges(), (fixture.nativeElement as HTMLElement).textContent);

    fixture.componentRef.setInput('preparacionId', 12);
    fixture.componentRef.setInput('pasoId', 54);
    expect(texto()).toContain('No se encontró el temporizador de este paso.');
    expect([t.textoEstado(), t.porcentajeRestante()]).toEqual(['', 0]);

    t.iniciar();
    expect(servicio.iniciar).not.toHaveBeenCalled();
    fixture.componentRef.setInput('habilitado', true);
    servicio.obtener.mockReturnValueOnce(respuesta('listo'));
    t.reintentar();
    expect(texto()).toContain('Preparado para comenzar');
    expect([t.textoCuenta(), t.porcentajeRestante()]).toEqual(['02:00', 100]);

    servicio.iniciar.mockReturnValueOnce(respuesta('en_marcha'));
    t.iniciar();
    expect(servicio.iniciar).toHaveBeenCalledWith(12, 54);
    expect(t.textoEstado()).toBe('En marcha');
    servicio.obtener.mockImplementation(() => respuesta('en_marcha', 90));
    vi.advanceTimersByTime(30_000);
    expect(t.textoCuenta()).toBe('01:30');
    expect(servicio.obtener).toHaveBeenCalledTimes(4);

    t.minutosExtra.set('0');
    t.ampliar();
    expect(t.error()).toBe('Añade un número entero de minutos entre 1 y 1440.');
    t.minutosExtra.set(' 2 ');
    servicio.ampliar.mockReturnValueOnce(respuesta('en_marcha', 5));
    t.ampliar();
    expect(servicio.ampliar).toHaveBeenCalledWith(12, 54, 2);

    servicio.obtener.mockImplementation(() => respuesta('finalizado', 0));
    vi.advanceTimersByTime(5_000);
    expect(t.restantes()).toBe(0);
    expect(sonido.start).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(5_000);
    expect(texto()).toContain('Tiempo terminado');
    expect(bloqueos.at(-1)).toBe(false);

    servicio.pausar.mockReturnValueOnce(respuesta('pausado', 3700));
    t.temporizador.update(actual => actual && { ...actual, estado: 'en_marcha' });
    t.pausar();
    expect([t.textoEstado(), t.textoCuenta()]).toEqual(['Pausado', '01:01:40']);

    servicio.iniciar.mockReturnValueOnce(throwError(() => ({ status: 401 })));
    t.iniciar();
    expect(t.error()).toBe('Tu sesión ha caducado. Vuelve a iniciar sesión.');
    servicio.pausar.mockReturnValueOnce(throwError(() => ({ status: 409, error: { error: 'Ya está pausado.' } })));
    t.pausar();
    expect(t.error()).toBe('Ya está pausado.');
    servicio.ampliar.mockReturnValueOnce(throwError(() => ({ status: 500 })));
    t.ampliar();
    expect(t.error()).toBe('No se pudo actualizar el temporizador.');

    fixture.componentRef.setInput('revision', 1);
    fixture.detectChanges();
    expect(t.textoEstado()).toBe('Tiempo terminado');
    expect(Date.now() - inicio).toBe(40_000);

    fixture.destroy();
    expect(audio.close).toHaveBeenCalledOnce();
  }, 15_000);
});
