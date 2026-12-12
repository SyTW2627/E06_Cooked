import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { FormBuilder } from '@angular/forms';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Perfil } from './perfil';
import { UsuarioService } from '../../services/usuario.service';
import { AuthService } from '../../services/auth.service';
import { ResenasService } from '../../services/resenas.service';
import { UsuarioPerfil } from '../../models/usuario';
import { PanelSocial } from '../../components/panel-social/panel-social';
import { ListasRecetas } from '../../components/listas-recetas/listas-recetas';

describe('Perfil: carga y edición', () => {
  let componente: Perfil;

  const usuarioPrueba: UsuarioPerfil = {
    id: 1,
    correo: 'prueba@example.com',
    nombre_usuario: 'usuario_prueba',
    nombre_visible: 'Usuario de prueba',
    avatar_url: null,
    creado_en: '2026-11-01T10:00:00Z',
    actualizado_en: '2026-11-01T10:00:00Z',
  };

  const usuarios = {
    obtenerMiPerfil: vi.fn(),
    actualizarMiPerfil: vi.fn(),
    cambiarContrasena: vi.fn(),
    subirAvatar: vi.fn(),
    obtenerMisEstadisticas: vi.fn(),
  };

  const auth = {
    logout: vi.fn(),
    actualizarUsuario: vi.fn(),
  };

  const router = {
    navigate: vi.fn(),
  };

  const resenas = {
    listarMias: vi.fn(),
  };

  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.removeItem('usuario');

    usuarios.obtenerMiPerfil.mockReturnValue(
      of({ usuario: usuarioPrueba })
    );

    usuarios.obtenerMisEstadisticas.mockReturnValue(
      of({
        estadisticas: {
          recetas_publicadas: 2,
          amigos: 3,
          resenas_publicadas: 0,
        },
      })
    );

    resenas.listarMias.mockReturnValue(
      of({
        items: [],
        total: 0,
        pagina: 1,
        limite: 5,
      })
    );

    router.navigate.mockResolvedValue(true);

    TestBed.configureTestingModule({
      providers: [
        FormBuilder,
        { provide: UsuarioService, useValue: usuarios },
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
        { provide: ResenasService, useValue: resenas },
      ],
    });

    componente = TestBed.runInInjectionContext(
      () => new Perfil()
    );
  });

  afterEach(() => {
    localStorage.removeItem('usuario');
    vi.restoreAllMocks();
  });

  // Carga inicial del perfil, estadísticas y reseñas del usuario.
  // Comprueba que se solicitan y muestran correctamente todos los datos.
  it('carga el perfil, las estadísticas y las reseñas al iniciar', () => {
    componente.ngOnInit();

    expect(usuarios.obtenerMiPerfil).toHaveBeenCalledTimes(1);
    expect(componente.usuario()).toEqual(usuarioPrueba);
    expect(componente.cargando()).toBe(false);
    expect(componente.errorCarga()).toBe('');

    expect(usuarios.obtenerMisEstadisticas)
      .toHaveBeenCalledTimes(1);
    expect(componente.estadisticas()).toEqual({
      recetas_publicadas: 2,
      amigos: 3,
      resenas_publicadas: 0,
    });

    expect(resenas.listarMias).toHaveBeenCalledWith(1);
    expect(componente.misResenas()).toEqual([]);
    expect(auth.logout).not.toHaveBeenCalled();
  });

  // Comprueba que una sesión no autorizada cierra sesión y redirige al login.
  it('cierra la sesión y redirige al login si el perfil devuelve 401', () => {
    usuarios.obtenerMiPerfil.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 401,
        statusText: 'Unauthorized',
      }))
    );

    componente.ngOnInit();

    expect(componente.cargando()).toBe(false);
    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
    expect(usuarios.obtenerMisEstadisticas)
      .not.toHaveBeenCalled();
    expect(resenas.listarMias).not.toHaveBeenCalled();
  });

  // Comprueba que se muestra un mensaje si falla la carga del perfil.
  it('muestra un error si no se puede cargar el perfil', () => {
    usuarios.obtenerMiPerfil.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error',
      }))
    );

    componente.ngOnInit();

    expect(componente.cargando()).toBe(false);
    expect(componente.usuario()).toBeNull();
    expect(componente.errorCarga()).toBe(
      'No se ha podido cargar tu perfil. Inténtalo de nuevo.'
    );
    expect(auth.logout).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  // Edición del perfil.
  // Comprueba que el formulario se rellena con los datos actuales del usuario.
  it('rellena el formulario con los datos actuales al abrir la edición', () => {
    componente.usuario.set(usuarioPrueba);

    componente.abrirEdicion();

    expect(componente.editandoPerfil()).toBe(true);
    expect(componente.formPerfil.getRawValue()).toEqual({
      nombre_visible: 'Usuario de prueba',
      nombre_usuario: 'usuario_prueba',
    });
  });

  // Comprueba que no se envía el perfil si el nombre visible está vacío.
  it('rechaza un perfil con nombre vacío sin llamar al servicio', () => {
    componente.formPerfil.setValue({
      nombre_visible: '   ',
      nombre_usuario: 'usuario_prueba',
    });

    componente.guardarPerfil();

    expect(usuarios.actualizarMiPerfil).not.toHaveBeenCalled();
    expect(componente.guardandoPerfil()).toBe(false);
    expect(componente.errorEdicion()).toBe(
      'Revisa los campos del formulario.'
    );
    expect(componente.formPerfil.controls.nombre_visible.touched)
      .toBe(true);
  });

  // Comprueba que los datos se normalizan y el perfil se actualiza correctamente.
  it('normaliza los datos y actualiza el usuario tras guardar el perfil', () => {
    const usuarioActualizado: UsuarioPerfil = {
      ...usuarioPrueba,
      nombre_visible: 'Joel',
      nombre_usuario: 'joel_prueba',
    };

    usuarios.actualizarMiPerfil.mockReturnValue(
      of({ usuario: usuarioActualizado })
    );

    componente.editandoPerfil.set(true);
    componente.formPerfil.setValue({
      nombre_visible: '  Joel  ',
      nombre_usuario: '  JOEL_Prueba  ',
    });

    componente.guardarPerfil();

    expect(usuarios.actualizarMiPerfil).toHaveBeenCalledExactlyOnceWith({
      nombre_visible: 'Joel',
      nombre_usuario: 'joel_prueba',
    });
    expect(componente.usuario()).toEqual(usuarioActualizado);
    expect(JSON.parse(localStorage.getItem('usuario')!))
      .toEqual(usuarioActualizado);
    expect(componente.guardandoPerfil()).toBe(false);
    expect(componente.editandoPerfil()).toBe(false);
    expect(componente.mensajeEdicion()).toBe(
      'Perfil actualizado correctamente.'
    );
  });

  // Cambio de contraseña.
  // Comprueba que no se cambia la contraseña si faltan campos obligatorios.
  it('rechaza el cambio de contraseña si faltan campos', () => {
    componente.guardarContrasena();

    expect(usuarios.cambiarContrasena).not.toHaveBeenCalled();
    expect(componente.guardandoContrasena()).toBe(false);
    expect(componente.errorContrasena()).toBe(
      'Completa los tres campos.'
    );
  });

  // Comprueba que se rechazan contraseñas nuevas diferentes en cada campo.
  it('rechaza contraseñas nuevas que no coinciden', () => {
    componente.formContrasena.setValue({
      contrasena_actual: 'Actual123',
      contrasena_nueva: 'Nueva123',
      confirmacion: 'Otra123',
    });

    componente.guardarContrasena();

    expect(usuarios.cambiarContrasena).not.toHaveBeenCalled();
    expect(componente.errorContrasena()).toBe(
      'Las contraseñas nuevas no coinciden.'
    );
  });

  // Comprueba que la nueva contraseña debe ser distinta de la actual.
  it('rechaza una contraseña nueva igual a la actual', () => {
    componente.formContrasena.setValue({
      contrasena_actual: 'Actual123',
      contrasena_nueva: 'Actual123',
      confirmacion: 'Actual123',
    });

    componente.guardarContrasena();

    expect(usuarios.cambiarContrasena).not.toHaveBeenCalled();
    expect(componente.errorContrasena()).toBe(
      'Elige una contraseña diferente de la actual.'
    );
  });

  // Comprueba que el cambio correcto cierra la sesión y solicita volver a iniciar sesión.
  it('cambia la contraseña y solicita iniciar sesión de nuevo', () => {
    usuarios.cambiarContrasena.mockReturnValue(
      of({ message: 'Contraseña actualizada' })
    );

    componente.usuario.set(usuarioPrueba);
    componente.editandoContrasena.set(true);
    componente.formContrasena.setValue({
      contrasena_actual: 'Actual123',
      contrasena_nueva: 'Nueva123',
      confirmacion: 'Nueva123',
    });

    componente.guardarContrasena();

    expect(usuarios.cambiarContrasena)
      .toHaveBeenCalledExactlyOnceWith({
        contrasena_actual: 'Actual123',
        contrasena_nueva: 'Nueva123',
      });

    expect(componente.guardandoContrasena()).toBe(false);
    expect(componente.editandoContrasena()).toBe(false);
    expect(componente.usuario()).toBeNull();
    expect(componente.formContrasena.getRawValue()).toEqual({
      contrasena_actual: '',
      contrasena_nueva: '',
      confirmacion: '',
    });

    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { motivo: 'contrasena-actualizada' },
    });
  });

  // Comprueba que un error del servidor se muestra sin cerrar la sesión.
  it('muestra el error del servidor sin cerrar la sesión si la contraseña actual es incorrecta', () => {
    usuarios.cambiarContrasena.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 403,
        statusText: 'Forbidden',
        error: { error: 'La contraseña actual es incorrecta.' },
      }))
    );

    componente.usuario.set(usuarioPrueba);
    componente.editandoContrasena.set(true);
    componente.formContrasena.setValue({
      contrasena_actual: 'Incorrecta123',
      contrasena_nueva: 'Nueva123',
      confirmacion: 'Nueva123',
    });

    componente.guardarContrasena();

    expect(componente.guardandoContrasena()).toBe(false);
    expect(componente.editandoContrasena()).toBe(true);
    expect(componente.usuario()).toEqual(usuarioPrueba);
    expect(componente.errorContrasena()).toBe(
      'La contraseña actual es incorrecta.'
    );
    expect(auth.logout).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  // Comprobación de las reseñas publicadas por el usuario.
  // Comprueba que se cargan las reseñas y se calcula el número de páginas.
  it('carga las reseñas y calcula el número de páginas', () => {
    const resena = {
      id: 19,
      puntuacion: 4,
      comentario: 'Muy buena receta',
      creado_en: '2026-11-12T20:00:00Z',
      actualizado_en: '2026-11-12T20:00:00Z',
      receta_id: 2,
      receta_titulo: 'Arroz cremoso con setas',
    };

    resenas.listarMias.mockReturnValue(
      of({
        items: [resena],
        total: 6,
        pagina: 1,
        limite: 5,
      })
    );

    componente.cargarMisResenas();

    expect(resenas.listarMias).toHaveBeenCalledExactlyOnceWith(1);
    expect(componente.misResenas()).toEqual([resena]);
    expect(componente.totalResenas()).toBe(6);
    expect(componente.paginaResenas()).toBe(1);
    expect(componente.totalPaginasResenas()).toBe(2);
    expect(componente.cargandoResenas()).toBe(false);
    expect(componente.errorResenas()).toBe('');
  });

  // Comprueba que un usuario sin reseñas conserva una única página vacía.
  it('mantiene una página cuando el usuario no tiene reseñas', () => {
    componente.cargarMisResenas();

    expect(componente.misResenas()).toEqual([]);
    expect(componente.totalResenas()).toBe(0);
    expect(componente.totalPaginasResenas()).toBe(1);
    expect(componente.cargandoResenas()).toBe(false);
    expect(componente.errorResenas()).toBe('');
  });

  // Comprueba que se consulta la última página válida si la solicitada no existe.
  it('consulta la última página disponible si la solicitada ya no existe', () => {
    resenas.listarMias
      .mockReturnValueOnce(
        of({
          items: [],
          total: 6,
          pagina: 3,
          limite: 5,
        })
      )
      .mockReturnValueOnce(
        of({
          items: [],
          total: 6,
          pagina: 2,
          limite: 5,
        })
      );

    componente.cargarMisResenas(3);

    expect(resenas.listarMias).toHaveBeenCalledTimes(2);
    expect(resenas.listarMias).toHaveBeenNthCalledWith(1, 3);
    expect(resenas.listarMias).toHaveBeenNthCalledWith(2, 2);
    expect(componente.paginaResenas()).toBe(2);
    expect(componente.totalPaginasResenas()).toBe(2);
    expect(componente.cargandoResenas()).toBe(false);
  });

  // Comprueba que se muestra un error cuando falla la carga de reseñas.
  it('muestra un error cuando falla la carga de las reseñas', () => {
    resenas.listarMias.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error',
      }))
    );

    componente.cargarMisResenas();

    expect(componente.cargandoResenas()).toBe(false);
    expect(componente.errorResenas()).toBe(
      'No se han podido cargar tus reseñas. Inténtalo de nuevo.'
    );
    expect(auth.logout).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  // Comprueba que una sesión no autorizada al consultar reseñas cierra sesión.
  it('cierra la sesión si la consulta de reseñas devuelve 401', () => {
    resenas.listarMias.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 401,
        statusText: 'Unauthorized',
      }))
    );

    componente.cargarMisResenas();

    expect(componente.cargandoResenas()).toBe(false);
    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  // Avatar del usuario y limite de contraseña
    function eventoAvatar(archivo: File): Event {
    const input = document.createElement('input');
    input.type = 'file';

    Object.defineProperty(input, 'files', {
      value: [archivo],
    });

    return { target: input } as unknown as Event;
  }

  it('rechaza un avatar que supera los 2 MB', () => {
    const archivo = new File(
      [new Uint8Array(2 * 1024 * 1024 + 1)],
      'avatar.png',
      { type: 'image/png' }
    );

    componente.seleccionarAvatar(eventoAvatar(archivo));

    expect(usuarios.subirAvatar).not.toHaveBeenCalled();
    expect(componente.subiendoAvatar()).toBe(false);
    expect(componente.errorAvatar()).toBe(
      'La imagen no puede superar los 2 MB.'
    );
  });

  it('actualiza el usuario y sincroniza AuthService tras subir el avatar', () => {
    const archivo = new File(['imagen'], 'avatar.png', {
      type: 'image/png',
    });

    const usuarioActualizado: UsuarioPerfil = {
      ...usuarioPrueba,
      avatar_url: '/api/usuario/1/avatar?v=123456',
    };

    usuarios.subirAvatar.mockReturnValue(
      of({ usuario: usuarioActualizado })
    );

    componente.seleccionarAvatar(eventoAvatar(archivo));

    expect(usuarios.subirAvatar)
      .toHaveBeenCalledExactlyOnceWith(archivo);

    expect(componente.usuario()).toEqual(usuarioActualizado);

    expect(auth.actualizarUsuario)
      .toHaveBeenCalledExactlyOnceWith(usuarioActualizado);

    expect(componente.subiendoAvatar()).toBe(false);

    expect(componente.mensajeAvatar()).toBe(
      'Foto actualizada correctamente.'
    );
  });

  it('muestra el error del servidor cuando falla la subida del avatar', () => {
    const archivo = new File(['imagen'], 'avatar.png', {
      type: 'image/png',
    });

    usuarios.subirAvatar.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 400,
        statusText: 'Bad Request',
        error: { error: 'Formato de imagen no permitido.' },
      }))
    );

    componente.usuario.set(usuarioPrueba);
    componente.seleccionarAvatar(eventoAvatar(archivo));

    expect(componente.subiendoAvatar()).toBe(false);
    expect(componente.usuario()).toEqual(usuarioPrueba);
    expect(componente.errorAvatar()).toBe(
      'Formato de imagen no permitido.'
    );
    expect(componente.mensajeAvatar()).toBe('');
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it.each([4, 19])(
    'rechaza una contraseña nueva de %i caracteres',
    (longitud) => {
      const nueva = 'a'.repeat(longitud);

      componente.formContrasena.setValue({
        contrasena_actual: 'Actual123',
        contrasena_nueva: nueva,
        confirmacion: nueva,
      });

      componente.guardarContrasena();

      expect(usuarios.cambiarContrasena).not.toHaveBeenCalled();
      expect(componente.guardandoContrasena()).toBe(false);
      expect(componente.errorContrasena()).toBe(
        'La nueva contraseña debe tener entre 5 y 18 caracteres.'
      );
    }
  );

  it.each([5, 18])(
    'permite enviar una contraseña nueva de %i caracteres',
    (longitud) => {
      const nueva = 'a'.repeat(longitud);

      usuarios.cambiarContrasena.mockReturnValue(
        of({ message: 'Contraseña actualizada' })
      );

      componente.formContrasena.setValue({
        contrasena_actual: 'Actual123',
        contrasena_nueva: nueva,
        confirmacion: nueva,
      });

      componente.guardarContrasena();

      expect(usuarios.cambiarContrasena)
        .toHaveBeenCalledExactlyOnceWith({
          contrasena_actual: 'Actual123',
          contrasena_nueva: nueva,
        });
    }
  );
  describe('plantilla', () => {
    const persona = { avatar_url: null, creado_en: '2026-11-03T10:00:00Z' };
    const resena = {
      id: 1, puntuacion: 4, comentario: 'Muy rica', creado_en: '2026-11-02T10:00:00Z',
      actualizado_en: '2026-11-02T10:00:00Z', receta_id: 8, receta_titulo: 'Arroz al horno',
    };
    const guardada = {
      titulo: 'Lentejas', imagen_url: null, tiempo_preparacion_min: 30, valoracion_media: '4.0',
      num_resenas: 2, guardada_en: '2026-11-02T10:00:00Z', estado_actualizado_en: '2026-11-02T10:00:00Z',
    };

    function renderizar() {
      resenas.listarMias.mockReturnValue(of({
        items: [resena, { ...resena, id: 2, comentario: null }], total: 12, pagina: 1, limite: 5,
      }));
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          provideHttpClient(),
          provideHttpClientTesting(),
          { provide: UsuarioService, useValue: usuarios },
          { provide: AuthService, useValue: { ...auth, sesionActiva: () => false, usuarioActual: () => null } },
          { provide: ResenasService, useValue: resenas },
        ],
      });

      const fixture = TestBed.createComponent(Perfil);
      fixture.detectChanges();

      const http = TestBed.inject(HttpTestingController);
      http.expectOne('/api/social/amigos').flush({
        amigos: [{ ...persona, id: 2, nombre_usuario: 'ana', nombre_visible: 'Ana', amistad_id: 9, aceptado_en: persona.creado_en }],
      });
      http.expectOne('/api/social/solicitudes').flush({
        recibidas: [{ ...persona, id: 4, usuario_id: 3, nombre_usuario: 'luis', nombre_visible: 'Luis', direccion: 'recibida' }],
        enviadas: [{ ...persona, id: 5, usuario_id: 6, nombre_usuario: 'eva', nombre_visible: 'Eva', direccion: 'enviada' }],
      });
      http.expectOne(peticion => peticion.url === '/api/social/recetas-compartidas').flush({
        recibidas: [{
          ...persona, id: 7, receta_id: 8, emisor_id: 2, titulo: 'Paella compartida', imagen_url: '/img.webp',
          emisor_nombre_usuario: 'ana', emisor_nombre_visible: 'Ana', emisor_avatar_url: null,
        }],
        total: 12, pagina: 1, total_paginas: 2,
      });
      http.expectOne('/api/recetas-guardadas').flush({
        recetas: [
          { ...guardada, id: 1, dificultad: 'facil', estado: 'pendiente' },
          { ...guardada, id: 2, titulo: 'Crema', imagen_url: '/crema.webp', dificultad: 'media', estado: 'pendiente' },
          { ...guardada, id: 3, titulo: 'Guiso', dificultad: 'dificil', estado: 'finalizada' },
        ],
      });
      return fixture;
    }

    it.each([
      ['amigos', 'pendiente', () => undefined, ['Ana', 'Arroz al horno', 'Muy rica', 'Página 1 de 3', 'Lentejas', 'Crema']],
      ['solicitudes', 'finalizada', (perfil: Perfil) => {
        perfil.abrirEdicion();
        perfil.formPerfil.setValue({ nombre_visible: '', nombre_usuario: 'x' });
        perfil.formPerfil.markAllAsTouched();
        perfil.errorEdicion.set('Revisa los campos del formulario.');
        perfil.mensajeAvatar.set('Avatar actualizado.');
      }, ['Luis', 'Eva', 'Guiso', 'Revisa los campos del formulario.', 'Introduce un nombre', 'Avatar actualizado.']],
      ['recetas', 'en_preparacion', (perfil: Perfil) => {
        perfil.abrirCambioContrasena();
        perfil.errorContrasena.set('Contraseña incorrecta.');
        perfil.errorAvatar.set('Imagen no válida.');
        perfil.estadisticas.set(null);
        perfil.errorEstadisticas.set('Sin estadísticas.');
      }, ['Paella compartida', 'Guardar contraseña', 'Contraseña incorrecta.', 'Imagen no válida.', 'Sin estadísticas.']],
    ] as const)('muestra la vista social %s y la lista %s', (vista, estado, preparar, textos) => {
      const fixture = renderizar();
      fixture.debugElement.query(By.directive(PanelSocial)).componentInstance.cambiarVista(vista);
      fixture.debugElement.query(By.directive(ListasRecetas)).componentInstance.seleccionarEstado(estado);
      preparar(fixture.componentInstance);
      fixture.detectChanges();

      const contenido = (fixture.nativeElement as HTMLElement).textContent;
      for (const texto of textos) {
        expect(contenido).toContain(texto);
      }
    });
  });
  describe('lógica restante', () => {
    const fallo = (status: number, error: unknown = null) => throwError(() => new HttpErrorResponse({ status, error }));
    const evento = (archivo?: File) => ({ target: { files: archivo ? [archivo] : [], value: 'foto.png' } }) as unknown as Event;
    const cierresDeSesion = () => auth.logout.mock.calls.length;

    it('protege las acciones en curso y traduce los errores de perfil, contraseña, avatar, estadísticas y reseñas', () => {
      componente.abrirEdicion();
      expect(componente.editandoPerfil()).toBe(false);

      componente.ngOnInit();
      componente.abrirEdicion();
      componente.abrirCambioContrasena();
      expect([componente.editandoPerfil(), componente.editandoContrasena()]).toEqual([true, false]);
      componente.seleccionarAvatar(evento(new File(['x'], 'foto.png')));
      expect(usuarios.subirAvatar).not.toHaveBeenCalled();

      componente.guardandoPerfil.set(true);
      componente.cancelarEdicion();
      componente.guardarPerfil();
      expect([componente.editandoPerfil(), usuarios.actualizarMiPerfil.mock.calls.length]).toEqual([true, 0]);
      componente.guardandoPerfil.set(false);

      usuarios.actualizarMiPerfil
        .mockReturnValueOnce(fallo(409, { error: 'Nombre ocupado.' }))
        .mockReturnValueOnce(fallo(500))
        .mockReturnValueOnce(fallo(401));
      componente.guardarPerfil();
      expect(componente.errorEdicion()).toBe('Nombre ocupado.');
      componente.guardarPerfil();
      expect(componente.errorEdicion()).toBe('No se han podido guardar los cambios. Inténtalo de nuevo.');
      componente.guardarPerfil();
      expect(cierresDeSesion()).toBe(1);
      componente.cancelarEdicion();
      expect([componente.editandoPerfil(), componente.errorEdicion()]).toEqual([false, '']);

      componente.abrirCambioContrasena();
      componente.guardandoContrasena.set(true);
      componente.cancelarCambioContrasena();
      componente.guardarContrasena();
      expect([componente.editandoContrasena(), usuarios.cambiarContrasena.mock.calls.length]).toEqual([true, 0]);
      componente.guardandoContrasena.set(false);

      componente.formContrasena.setValue({ contrasena_actual: 'a'.repeat(129), contrasena_nueva: 'nueva1', confirmacion: 'nueva1' });
      componente.guardarContrasena();
      expect(componente.errorContrasena()).toBe('La contraseña actual no puede superar los 128 caracteres.');
      componente.formContrasena.setValue({ contrasena_actual: 'actual1', contrasena_nueva: 'nueva1', confirmacion: 'nueva1' });
      usuarios.cambiarContrasena.mockReturnValueOnce(fallo(401));
      componente.guardarContrasena();
      expect([cierresDeSesion(), componente.formContrasena.getRawValue().contrasena_actual]).toEqual([2, '']);
      componente.cancelarCambioContrasena();
      expect(componente.editandoContrasena()).toBe(false);

      usuarios.subirAvatar.mockReturnValueOnce(fallo(401));
      componente.seleccionarAvatar(evento(new File(['x'], 'foto.png')));
      expect([cierresDeSesion(), componente.subiendoAvatar()]).toEqual([3, false]);

      componente.cargandoEstadisticas.set(true);
      componente.cargarEstadisticas();
      componente.cargandoEstadisticas.set(false);
      usuarios.obtenerMisEstadisticas.mockReturnValueOnce(fallo(500)).mockReturnValueOnce(fallo(401));
      componente.cargarEstadisticas();
      expect(componente.errorEstadisticas()).toBe('No se han podido cargar las estadísticas.');
      componente.cargarEstadisticas();
      expect(cierresDeSesion()).toBe(4);
      expect(usuarios.obtenerMisEstadisticas).toHaveBeenCalledTimes(3);

      componente.cargarMisResenas(0);
      componente.cargarMisResenas(1.5);
      expect(resenas.listarMias).toHaveBeenCalledOnce();
      expect(router.navigate).toHaveBeenCalledWith(['/login']);
    });
  });
});