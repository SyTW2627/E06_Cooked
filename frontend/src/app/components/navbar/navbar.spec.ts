import { TestBed, ComponentFixture } from '@angular/core/testing';
import { ElementRef, signal } from '@angular/core';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Navbar } from './navbar';
import { AuthService } from '../../services/auth.service';

const PLANTILLA = `
  <div class="navbar__user">
    <button class="navbar__profile" (click)="alternarMenu()">Perfil</button>
    <button class="navbar__logout" (click)="cerrarSesion()">Cerrar sesión</button>
  </div>
  <div class="fuera">Fuera</div>
`;

describe('Navbar', () => {
  const auth = { logout: vi.fn() };
  const router = { navigate: vi.fn() };

  let fixture: ComponentFixture<Navbar>;
  let componente: Navbar;

  const elemento = <T extends HTMLElement>(selector: string) =>
    fixture.nativeElement.querySelector(selector) as T;

  const pulsarEscape = () =>
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

  const preparar = () => {
    vi.resetAllMocks();
    router.navigate.mockResolvedValue(true);

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
      ],
    });
    TestBed.overrideComponent(Navbar, {
      set: {
        imports: [],
        template: PLANTILLA,
        templateUrl: undefined,
        styleUrl: undefined,
      },
    });

    fixture = TestBed.createComponent(Navbar);
    componente = fixture.componentInstance;
    fixture.detectChanges();
  };
  beforeEach(preparar);

  const limpiar = () => {
    vi.restoreAllMocks();
  };
  afterEach(limpiar);

  function reiniciar() {
    limpiar();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  describe('menú de usuario', () => {
    it('empieza cerrado, expone el servicio de autenticación y alternarMenu abre y cierra el menú', () => {
      expect(componente.menuAbierto()).toBe(false);

      reiniciar();

      expect(componente.auth).toBe(auth);

      reiniciar();

      componente.alternarMenu();
      expect(componente.menuAbierto()).toBe(true);

      componente.alternarMenu();
      expect(componente.menuAbierto()).toBe(false);
    }, 15_000);

    it('cerrarMenu cierra el menú abierto, cerrarMenu no hace nada si ya está cerrado y el botón de perfil abre el menú y su propio clic no lo cierra', () => {
      componente.menuAbierto.set(true);

      componente.cerrarMenu();

      expect(componente.menuAbierto()).toBe(false);

      reiniciar();

      componente.cerrarMenu();

      expect(componente.menuAbierto()).toBe(false);

      reiniciar();

      elemento('.navbar__profile').click();

      expect(componente.menuAbierto()).toBe(true);
    }, 15_000);

    it('un segundo clic en el botón de perfil lo cierra', () => {
      const boton = elemento('.navbar__profile');

      boton.click();
      boton.click();

      expect(componente.menuAbierto()).toBe(false);
    }, 15_000);
  });

  describe('cerrar al pulsar fuera', () => {
    it('un clic fuera de la zona de usuario cierra el menú, un clic sobre el propio documento cierra el menú y un clic dentro de la zona de usuario no cierra el menú', () => {
      componente.menuAbierto.set(true);

      elemento('.fuera').click();

      expect(componente.menuAbierto()).toBe(false);

      reiniciar();

      componente.menuAbierto.set(true);

      document.dispatchEvent(new Event('click'));

      expect(componente.menuAbierto()).toBe(false);

      reiniciar();

      componente.menuAbierto.set(true);

      elemento('.navbar__logout').parentElement?.click();

      expect(componente.menuAbierto()).toBe(true);
    }, 15_000);

    it('con el menú cerrado un clic fuera no hace nada y ignora eventos cuyo destino no es un nodo', () => {
      const cerrar = vi.spyOn(componente, 'cerrarMenu');

      elemento('.fuera').click();

      expect(cerrar).not.toHaveBeenCalled();
      expect(componente.menuAbierto()).toBe(false);

      reiniciar();

      componente.menuAbierto.set(true);

      componente.cerrarAlPulsarFuera({ target: null } as unknown as Event);

      expect(componente.menuAbierto()).toBe(true);
    }, 15_000);
  });

  describe('cerrar con Escape', () => {
    it('cierra el menú y devuelve el foco al botón de perfil, con el menú cerrado no hace nada ni mueve el foco y otras teclas no cierran el menú', () => {
      const boton = elemento<HTMLButtonElement>('.navbar__profile');
      componente.menuAbierto.set(true);

      pulsarEscape();

      expect(componente.menuAbierto()).toBe(false);
      expect(document.activeElement).toBe(boton);

      reiniciar();

      const foco = vi.spyOn(elemento<HTMLButtonElement>('.navbar__profile'), 'focus');

      pulsarEscape();

      expect(componente.menuAbierto()).toBe(false);
      expect(foco).not.toHaveBeenCalled();

      reiniciar();

      componente.menuAbierto.set(true);

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

      expect(componente.menuAbierto()).toBe(true);
    }, 15_000);
  });

  describe('cerrar sesión', () => {
    it('cierra la sesión, cierra el menú y navega al login y el botón de cerrar sesión hace lo mismo desde la plantilla', () => {
      componente.menuAbierto.set(true);

      componente.cerrarSesion();

      expect(auth.logout).toHaveBeenCalledOnce();
      expect(componente.menuAbierto()).toBe(false);
      expect(router.navigate).toHaveBeenCalledExactlyOnceWith(['/login']);
      expect(auth.logout.mock.invocationCallOrder[0]).toBeLessThan(
        router.navigate.mock.invocationCallOrder[0]
      );

      reiniciar();

      componente.menuAbierto.set(true);

      elemento('.navbar__logout').click();

      expect(auth.logout).toHaveBeenCalledOnce();
      expect(componente.menuAbierto()).toBe(false);
      expect(router.navigate).toHaveBeenCalledWith(['/login']);
    }, 15_000);
  });
});

describe('Navbar: avatar y menú de enlaces', () => {
  it('usa el avatar por defecto sin sesión o si la foto falla y alterna el menú de enlaces', () => {
    const usuario = signal<{ avatar_url: string | null } | null>({ avatar_url: '/fotos/ana.webp' });
    const sesion = signal(false);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { sesionActiva: sesion, usuarioActual: usuario } },
        { provide: Router, useValue: {} },
        { provide: ElementRef, useValue: new ElementRef(document.createElement('nav')) },
      ],
    });
    const barra = TestBed.runInInjectionContext(() => new Navbar());

    expect(barra.avatarUrl()).toBe(barra.avatarPorDefecto);
    sesion.set(true);
    expect(barra.avatarUrl()).toBe('/fotos/ana.webp');
    barra.avatarConError();
    expect(barra.avatarUrl()).toBe(barra.avatarPorDefecto);
    usuario.set({ avatar_url: '/fotos/nueva.webp' });
    expect(barra.avatarUrl()).toBe('/fotos/nueva.webp');
    usuario.set(null);
    barra.avatarConError();
    expect(barra.avatarUrl()).toBe(barra.avatarPorDefecto);

    barra.alternarMenuLinks();
    expect(barra.menuLinksAbierto()).toBe(true);
    barra.alternarMenuLinks();
    barra.alternarMenuLinks();
    barra.cerrarMenuLinks();
    expect(barra.menuLinksAbierto()).toBe(false);
  });
});
