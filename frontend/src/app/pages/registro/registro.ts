import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

function contrasenasIguales(control: AbstractControl): ValidationErrors | null {
  const contrasena = control.get('contrasena')?.value;
  const confirmar = control.get('confirmar')?.value;
  return contrasena === confirmar ? null : { noCoinciden: true };
}

@Component({
  selector: 'app-registro',
  imports: [ReactiveFormsModule, RouterLink],
  styleUrl: './registro.scss',
  templateUrl: './registro.html',
})

export class Registro {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  mostrarPassword = signal(false);
  cargando = signal(false);
  errorRegistro = signal('');

  form = this.fb.nonNullable.group(
    {
      nombre_visible: ['', [Validators.required, Validators.maxLength(100)]],
      nombre_usuario: [
        '',
        [Validators.required, Validators.pattern(/^[a-zA-Z0-9_.-]{3,50}$/)],
      ],
      correo: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
      contrasena: [
        '',
        [Validators.required, Validators.minLength(5), Validators.maxLength(18)],
      ],
      confirmar: ['', [Validators.required]],
    },
    { validators: contrasenasIguales }
  );

  alternarPassword(): void {
    this.mostrarPassword.update((v) => !v);
  }

  registrar(): void {
    this.errorRegistro.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    const { nombre_visible, nombre_usuario, correo, contrasena } = this.form.getRawValue();

    this.auth
      .register({ correo, nombre_usuario, nombre_visible, contrasena })
      .subscribe({
        next: () => {
          // El registro no devuelve token: iniciamos sesión con las mismas credenciales
          this.auth.login(correo, contrasena).subscribe({
            next: () => {
              this.cargando.set(false);
              this.router.navigate(['/registro/preferencias']);
            },
            error: () => {
              this.cargando.set(false);
              this.router.navigate(['/login']);
            },
          });
        },
        error: (err: HttpErrorResponse) => {
          this.cargando.set(false);
          this.errorRegistro.set(
            err.error?.error ?? 'No se pudo conectar con el servidor.'
          );
        },
      });
  }
}