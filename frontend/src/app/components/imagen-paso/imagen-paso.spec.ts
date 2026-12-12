import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImagenPaso } from './imagen-paso';
import { PreparacionesService } from '../../services/preparaciones.service';

describe('ImagenPaso', () => {
  const crearUrl = URL.createObjectURL;
  const revocarUrl = URL.revokeObjectURL;

  afterEach(() => {
    URL.createObjectURL = crearUrl;
    URL.revokeObjectURL = revocarUrl;
  });

  it('carga, muestra, reintenta y avisa de los fallos de la imagen del paso', () => {
    const peticiones: Subject<Blob>[] = [];
    const servicio = {
      obtenerImagenPaso: vi.fn(() => {
        peticiones.push(new Subject<Blob>());
        return peticiones.at(-1)!;
      }),
    };
    URL.createObjectURL = vi.fn(() => 'blob:paso');
    URL.revokeObjectURL = vi.fn();

    TestBed.configureTestingModule({ providers: [{ provide: PreparacionesService, useValue: servicio }] });
    const fixture = TestBed.createComponent(ImagenPaso);
    const elemento = fixture.nativeElement as HTMLElement;
    const pintar = () => {
      fixture.detectChanges();
      return elemento.textContent?.trim() ?? '';
    };

    fixture.componentRef.setInput('preparacionId', 12);
    fixture.componentRef.setInput('pasoId', 54);
    fixture.componentRef.setInput('numero', 2);
    pintar();
    expect(servicio.obtenerImagenPaso).not.toHaveBeenCalled();
    elemento.querySelector('.imagen-paso__ilustracion')!.dispatchEvent(new Event('error'));
    pintar();
    expect(elemento.querySelector('.imagen-paso__ilustracion')).toBeNull();

    fixture.componentRef.setInput('tieneImagen', true);
    expect(pintar()).toBe('Cargando imagen del paso…');
    expect(servicio.obtenerImagenPaso).toHaveBeenCalledWith(12, 54);

    peticiones[0].next(new Blob(['webp']));
    pintar();
    const foto = elemento.querySelector<HTMLImageElement>('.imagen-paso__foto')!;
    expect(foto.getAttribute('src')).toBe('blob:paso');
    expect(foto.alt).toBe('Imagen orientativa del paso 2');

    foto.dispatchEvent(new Event('error'));
    expect(pintar()).toContain('No se pudo mostrar la imagen de este paso.');

    elemento.querySelector<HTMLButtonElement>('.imagen-paso__reintentar')!.click();
    pintar();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:paso');
    expect(servicio.obtenerImagenPaso).toHaveBeenCalledTimes(2);

    peticiones[1].error(new Error('404'));
    expect(pintar()).toContain('No se pudo cargar la imagen de este paso.');
  }, 15_000);
});
