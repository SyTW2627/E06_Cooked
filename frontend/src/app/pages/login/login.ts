import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';


@Component({
  imports: [RouterLink, ReactiveFormsModule],
  selector: 'app-login',
  styleUrl: './login.scss',
  templateUrl: './login.html',
})
export class Login {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  readonly contrasenaActualizada =
  inject(ActivatedRoute).snapshot.queryParams['motivo'] ===
  'contrasena-actualizada';

  mostrarPassword = signal(false);
  cargando = signal(false);
  errorLogin = signal('');

  form = this.fb.nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
    contrasena: ['', [Validators.required]],
  });

  alternarPassword(): void {
    this.mostrarPassword.update((v) => !v);
  }

  iniciarSesion(): void {
    this.errorLogin.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    const { correo, contrasena } = this.form.getRawValue();

    this.auth.login(correo, contrasena).subscribe({
      next: () => this.router.navigate(['/']),
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.errorLogin.set(err.error?.error ?? 'No se pudo conectar con el servidor.');
      },
    });
  }
}