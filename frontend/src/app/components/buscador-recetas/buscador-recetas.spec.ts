import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { BuscadorRecetas } from './buscador-recetas';

describe('BuscadorRecetas', () => {
  function crear(entradas: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(BuscadorRecetas);
    for (const [nombre, valor] of Object.entries(entradas)) {
      fixture.componentRef.setInput(nombre, valor);
    }
    fixture.detectChanges();
    return fixture;
  }

  describe('entradas', () => {
    it('tiene valor vacío y el placeholder por defecto, recibe el valor y el placeholder del componente padre y actualiza el valor cuando el padre lo cambia', () => {
      {
        const componente = crear().componentInstance;

        expect(componente.valor()).toBe('');
        expect(componente.placeholder()).toBe('Buscar por nombre');
      }

      vi.clearAllMocks();
      TestBed.resetTestingModule();

      {
        const componente = crear({ valor: 'gazpacho', placeholder: 'Busca una receta' })
          .componentInstance;

        expect(componente.valor()).toBe('gazpacho');
        expect(componente.placeholder()).toBe('Busca una receta');
      }

      vi.clearAllMocks();
      TestBed.resetTestingModule();

      const fixture = crear({ valor: 'gazpacho' });

      fixture.componentRef.setInput('valor', 'tortilla');
      fixture.detectChanges();

      expect(fixture.componentInstance.valor()).toBe('tortilla');
    }, 15_000);
  });

  describe('salida buscar', () => {
    it('emite el texto a quien esté suscrito, emite cada búsqueda por separado y emite a todos los suscriptores', () => {
      {
        const componente = crear().componentInstance;
        const alBuscar = vi.fn();
        componente.buscar.subscribe(alBuscar);

        componente.buscar.emit('gazpacho');

        expect(alBuscar).toHaveBeenCalledExactlyOnceWith('gazpacho');
      }

      vi.clearAllMocks();
      TestBed.resetTestingModule();

      {
        const componente = crear().componentInstance;
        const alBuscar = vi.fn();
        componente.buscar.subscribe(alBuscar);

        componente.buscar.emit('gazpacho');
        componente.buscar.emit('tortilla');

        expect(alBuscar).toHaveBeenCalledTimes(2);
        expect(alBuscar).toHaveBeenNthCalledWith(1, 'gazpacho');
        expect(alBuscar).toHaveBeenNthCalledWith(2, 'tortilla');
      }

      vi.clearAllMocks();
      TestBed.resetTestingModule();

      {
        const componente = crear().componentInstance;
        const primero = vi.fn();
        const segundo = vi.fn();
        componente.buscar.subscribe(primero);
        componente.buscar.subscribe(segundo);

        componente.buscar.emit('arroz');

        expect(primero).toHaveBeenCalledWith('arroz');
        expect(segundo).toHaveBeenCalledWith('arroz');
      }
    }, 15_000);

    it('deja de emitir a un suscriptor que se da de baja', () => {
      const componente = crear().componentInstance;
      const alBuscar = vi.fn();
      const suscripcion = componente.buscar.subscribe(alBuscar);

      suscripcion.unsubscribe();
      componente.buscar.emit('arroz');

      expect(alBuscar).not.toHaveBeenCalled();
    }, 15_000);
  });
});