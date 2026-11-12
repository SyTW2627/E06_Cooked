
import {
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink} from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Navbar } from '../../components/navbar/navbar';
import { UsuarioPerfil } from '../../models/usuario';
import { UsuarioService } from '../../services/usuario.service';
import { AuthService } from '../../services/auth.service';
import { PanelSocial } from '../../components/panel-social/panel-social';
import { EstadisticasPerfil } from '../../models/estadisticas';
import { ListasRecetas } from '../../components/listas-recetas/listas-recetas';
import { DatePipe } from '@angular/common';
import { ResenaPropia } from '../../models/resena';
import { ResenasService } from '../../services/resenas.service';

@Component({
  imports: [Navbar, ReactiveFormsModule, PanelSocial, ListasRecetas, RouterLink, DatePipe,],
  selector: 'app-perfil',
  styleUrl: './perfil.scss',
  templateUrl: './perfil.html',
})
export class Perfil implements OnInit {
  readonly subiendoAvatar = signal(false);
  readonly errorAvatar = signal('');
  readonly mensajeAvatar = signal('');

  private usuarios = inject(UsuarioService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private destruccion = inject(DestroyRef);
  private fb = inject(FormBuilder);

  readonly usuario = signal<UsuarioPerfil | null>(null);
  readonly cargando = signal(true);
  readonly errorCarga = signal('');

  readonly editandoPerfil = signal(false);
  readonly guardandoPerfil = signal(false);
  readonly errorEdicion = signal('');
  readonly mensajeEdicion = signal('');

  readonly estadisticas = signal<EstadisticasPerfil | null>(null);
  readonly cargandoEstadisticas = signal(false);
  readonly errorEstadisticas = signal('');

  readonly misResenas = signal<ResenaPropia[]>([]);
  readonly cargandoResenas = signal(false);
  readonly errorResenas = signal('');
  readonly paginaResenas = signal(1);
  readonly totalResenas = signal(0);
  readonly totalPaginasResenas = signal(1);

  private resenasService = inject(ResenasService);

  readonly formPerfil = this.fb.nonNullable.group({
    nombre_visible: [
      '',
      [Validators.required, Validators.maxLength(100)],
    ],
    nombre_usuario: [
      '',
      [
        Validators.required,
        Validators.pattern(/^[a-zA-Z0-9_.-]{3,50}$/),
      ],
    ],

  });

  readonly editandoContrasena = signal(false);
  readonly guardandoContrasena = signal(false);
  readonly errorContrasena = signal('');

  readonly formContrasena = this.fb.nonNullable.group({
    contrasena_actual: ['', [Validators.required]],
    contrasena_nueva: ['', [Validators.required]],
    confirmacion: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.cargarPerfil();
  }

  cargarPerfil(): void {
    this.cargando.set(true);
    this.errorCarga.set('');

    this.usuarios.obtenerMiPerfil()
      .pipe(takeUntilDestroyed(this.destruccion))
      .subscribe({
        next: (respuesta) => {
          this.usuario.set(respuesta.usuario);
          this.cargando.set(false);
          this.cargarEstadisticas();
          this.cargarMisResenas();
        },
        error: (error: HttpErrorResponse) => {
          this.cargando.set(false);

          if (error.status === 401) {
            this.cerrarSesionCaducada();
            return;
          }

          this.errorCarga.set(
            'No se ha podido cargar tu perfil. Inténtalo de nuevo.'
          );
        },
      });
  }

  abrirEdicion(): void {
    const usuario = this.usuario();

    if (!usuario) {
      return;
    }

    this.formPerfil.reset({
      nombre_visible: usuario.nombre_visible,
      nombre_usuario: usuario.nombre_usuario,

    });

    this.errorEdicion.set('');
    this.mensajeEdicion.set('');
    this.editandoPerfil.set(true);
  }

  cancelarEdicion(): void {
    if (this.guardandoPerfil()) {
      return;
    }

    this.errorEdicion.set('');
    this.editandoPerfil.set(false);
  }

  guardarPerfil(): void {
    if (this.guardandoPerfil()) {
      return;
    }

    const valores = this.formPerfil.getRawValue();

    const cambios = {
      nombre_visible: valores.nombre_visible.trim(),
      nombre_usuario: valores.nombre_usuario.trim().toLowerCase(),
    };

    this.formPerfil.setValue(cambios);
    this.errorEdicion.set('');
    this.mensajeEdicion.set('');

    if (this.formPerfil.invalid) {
      this.formPerfil.markAllAsTouched();
      this.errorEdicion.set('Revisa los campos del formulario.');
      return;
    }

    this.guardandoPerfil.set(true);

    this.usuarios.actualizarMiPerfil(cambios)
      .pipe(takeUntilDestroyed(this.destruccion))
      .subscribe({
        next: (respuesta) => {
          this.usuario.set(respuesta.usuario);

          localStorage.setItem(
            'usuario',
            JSON.stringify(respuesta.usuario)
          );

          this.guardandoPerfil.set(false);
          this.editandoPerfil.set(false);
          this.mensajeEdicion.set('Perfil actualizado correctamente.');
        },
        error: (error: HttpErrorResponse) => {
          this.guardandoPerfil.set(false);

          if (error.status === 401) {
            this.cerrarSesionCaducada();
            return;
          }

          const mensaje = error.error?.error;

          this.errorEdicion.set(
            typeof mensaje === 'string'
              ? mensaje
              : 'No se han podido guardar los cambios. Inténtalo de nuevo.'
          );
        },
      });



  }

  abrirCambioContrasena(): void {
    if (this.editandoPerfil()) {
      return;
    }

    this.formContrasena.reset();
    this.errorContrasena.set('');
    this.editandoContrasena.set(true);
  }

  cancelarCambioContrasena(): void {
    if (this.guardandoContrasena()) {
      return;
    }

    this.formContrasena.reset();
    this.errorContrasena.set('');
    this.editandoContrasena.set(false);
  }

  guardarContrasena(): void {
    if (this.guardandoContrasena()) {
      return;
    }

    this.errorContrasena.set('');

    if (this.formContrasena.invalid) {
      this.formContrasena.markAllAsTouched();
      this.errorContrasena.set('Completa los tres campos.');
      return;
    }

    const datos = this.formContrasena.getRawValue();
    const longitudActual = [...datos.contrasena_actual].length;
    const longitudNueva = [...datos.contrasena_nueva].length;

    if (longitudActual > 128) {
      this.errorContrasena.set(
        'La contraseña actual no puede superar los 128 caracteres.'
      );
      return;
    }

    if (longitudNueva < 5 || longitudNueva > 18) {
      this.errorContrasena.set(
        'La nueva contraseña debe tener entre 5 y 128 caracteres.'
      );
      return;
    }

    if (datos.contrasena_nueva !== datos.confirmacion) {
      this.errorContrasena.set('Las contraseñas nuevas no coinciden.');
      return;
    }

    if (datos.contrasena_actual === datos.contrasena_nueva) {
      this.errorContrasena.set(
        'Elige una contraseña diferente de la actual.'
      );
      return;
    }

    this.guardandoContrasena.set(true);

    this.usuarios.cambiarContrasena({
      contrasena_actual: datos.contrasena_actual,
      contrasena_nueva: datos.contrasena_nueva,
    })
      .pipe(takeUntilDestroyed(this.destruccion))
      .subscribe({
        next: () => {
          this.formContrasena.reset();
          this.guardandoContrasena.set(false);
          this.editandoContrasena.set(false);

          this.auth.logout();
          this.usuario.set(null);

          void this.router.navigate(['/login'], {
            queryParams: { motivo: 'contrasena-actualizada' },
          });
        },
        error: (error: HttpErrorResponse) => {
          this.guardandoContrasena.set(false);

          if (error.status === 401) {
            this.formContrasena.reset();
            this.cerrarSesionCaducada();
            return;
          }

          const mensaje = error.error?.error;

          this.errorContrasena.set(
            typeof mensaje === 'string'
              ? mensaje
              : 'No se ha podido completar la solicitud. Inténtalo de nuevo.'
          );
        },
      });
  }
  seleccionarAvatar(evento: Event): void {
  const input = evento.target as HTMLInputElement;
  const archivo = input.files?.[0];

  input.value = '';

  if (
    !archivo ||
    this.subiendoAvatar() ||
    this.editandoPerfil() ||
    this.editandoContrasena()
  ) {
    return;
  }

  this.errorAvatar.set('');
  this.mensajeAvatar.set('');

  if (archivo.size > 2 * 1024 * 1024) {
    this.errorAvatar.set('La imagen no puede superar los 2 MB.');
    return;
  }

  this.subiendoAvatar.set(true);

  this.usuarios.subirAvatar(archivo)
    .pipe(takeUntilDestroyed(this.destruccion))
    .subscribe({
      next: respuesta => {
        this.usuario.set(respuesta.usuario);

        localStorage.setItem(
          'usuario',
          JSON.stringify(respuesta.usuario)
        );

        this.subiendoAvatar.set(false);
        this.mensajeAvatar.set('Foto actualizada correctamente.');
      },
      error: (error: HttpErrorResponse) => {
        this.subiendoAvatar.set(false);

        if (error.status === 401) {
          this.cerrarSesionCaducada();
          return;
        }

        const mensaje = error.error?.error;

        this.errorAvatar.set(
          typeof mensaje === 'string'
            ? mensaje
            : 'No se ha podido subir la imagen. Inténtalo de nuevo.'
        );
      }
    });
  }

  cargarEstadisticas(): void {
    if (this.cargandoEstadisticas()) {
      return;
    }

    this.cargandoEstadisticas.set(true);
    this.errorEstadisticas.set('');

    this.usuarios.obtenerMisEstadisticas()
      .pipe(takeUntilDestroyed(this.destruccion))
      .subscribe({
        next: (respuesta) => {
          this.estadisticas.set(respuesta.estadisticas);
          this.cargandoEstadisticas.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.cargandoEstadisticas.set(false);

          if (error.status === 401) {
            this.cerrarSesionCaducada();
            return;
          }

          this.errorEstadisticas.set(
            'No se han podido cargar las estadísticas.'
          );
        },
      });
  }

  cargarMisResenas(pagina = this.paginaResenas()): void {
    if (
      this.cargandoResenas() ||
      !Number.isInteger(pagina) ||
      pagina < 1
    ) {
      return;
    }

    this.cargandoResenas.set(true);
    this.errorResenas.set('');

    this.resenasService.listarMias(pagina)
      .pipe(takeUntilDestroyed(this.destruccion))
      .subscribe({
        next: (respuesta) => {
          const ultima = Math.max(
            1,
            Math.ceil(respuesta.total / respuesta.limite)
          );

          this.cargandoResenas.set(false);

          if (pagina > ultima) {
            this.cargarMisResenas(ultima);
            return;
          }

          this.misResenas.set(respuesta.items);
          this.totalResenas.set(respuesta.total);
          this.paginaResenas.set(respuesta.pagina);
          this.totalPaginasResenas.set(ultima);
        },
        error: (error: HttpErrorResponse) => {
          this.cargandoResenas.set(false);

          if (error.status === 401) {
            this.cerrarSesionCaducada();
            return;
          }

          this.errorResenas.set(
            'No se han podido cargar tus reseñas. Inténtalo de nuevo.'
          );
        },
      });
  }

  private cerrarSesionCaducada(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}