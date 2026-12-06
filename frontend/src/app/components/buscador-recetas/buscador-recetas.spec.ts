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
    it('tiene valor vacío y el placeholder por defecto', () => {
      const componente = crear().componentInstance;

      expect(componente.valor()).toBe('');
      expect(componente.placeholder()).toBe('Buscar por nombre');
    });

    it('recibe el valor y el placeholder del componente padre', () => {
      const componente = crear({ valor: 'gazpacho', placeholder: 'Busca una receta' })
        .componentInstance;

      expect(componente.valor()).toBe('gazpacho');
      expect(componente.placeholder()).toBe('Busca una receta');
    });

    it('actualiza el valor cuando el padre lo cambia', () => {
      const fixture = crear({ valor: 'gazpacho' });

      fixture.componentRef.setInput('valor', 'tortilla');
      fixture.detectChanges();

      expect(fixture.componentInstance.valor()).toBe('tortilla');
    });
  });

  describe('salida buscar', () => {
    it('emite el texto a quien esté suscrito', () => {
      const componente = crear().componentInstance;
      const alBuscar = vi.fn();
      componente.buscar.subscribe(alBuscar);

      componente.buscar.emit('gazpacho');

      expect(alBuscar).toHaveBeenCalledExactlyOnceWith('gazpacho');
    });

    it('emite cada búsqueda por separado', () => {
      const componente = crear().componentInstance;
      const alBuscar = vi.fn();
      componente.buscar.subscribe(alBuscar);

      componente.buscar.emit('gazpacho');
      componente.buscar.emit('tortilla');

      expect(alBuscar).toHaveBeenCalledTimes(2);
      expect(alBuscar).toHaveBeenNthCalledWith(1, 'gazpacho');
      expect(alBuscar).toHaveBeenNthCalledWith(2, 'tortilla');
    });

    it('emite a todos los suscriptores', () => {
      const componente = crear().componentInstance;
      const primero = vi.fn();
      const segundo = vi.fn();
      componente.buscar.subscribe(primero);
      componente.buscar.subscribe(segundo);

      componente.buscar.emit('arroz');

      expect(primero).toHaveBeenCalledWith('arroz');
      expect(segundo).toHaveBeenCalledWith('arroz');
    });

    it('deja de emitir a un suscriptor que se da de baja', () => {
      const componente = crear().componentInstance;
      const alBuscar = vi.fn();
      const suscripcion = componente.buscar.subscribe(alBuscar);

      suscripcion.unsubscribe();
      componente.buscar.emit('arroz');

      expect(alBuscar).not.toHaveBeenCalled();
    });
  });
});