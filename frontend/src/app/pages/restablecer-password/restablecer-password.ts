import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

function contrasenasIguales(control: AbstractControl): ValidationErrors | null {
  const contrasena = control.get('contrasena')?.value;
  const confirmar = control.get('confirmar')?.value;
  return contrasena === confirmar ? null : { noCoinciden: true };
}

@Component({
  selector: 'app-restablecer-password',
  imports: [ReactiveFormsModule, RouterLink],
  styleUrl: './restablecer-password.scss',
  templateUrl: './restablecer-password.html',
})
export class RestablecerPassword {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  // Token del enlace: /restablecer-password?token=...
  token = this.route.snapshot.queryParamMap.get('token') ?? '';
  tokenValido = /^[a-f0-9]{64}$/.test(this.token);

  mostrarPassword = signal(false);
  cargando = signal(false);
  completado = signal(false);
  errorEnvio = signal('');

  form = this.fb.nonNullable.group(
    {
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

  enviar(): void {
    this.errorEnvio.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    const { contrasena } = this.form.getRawValue();

    this.auth.restablecerPassword(this.token, contrasena).subscribe({
      next: () => {
        this.cargando.set(false);
        this.completado.set(true);
        setTimeout(() => this.router.navigate(['/login']), 2500);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.errorEnvio.set(
          err.error?.error ?? 'No se pudo conectar con el servidor.'
        );
      },
    });
  }
}