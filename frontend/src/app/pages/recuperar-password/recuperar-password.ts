import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-recuperar-password',
  imports: [ReactiveFormsModule, RouterLink],
  styleUrl: './recuperar-password.scss',
  templateUrl: './recuperar-password.html',
})
export class RecuperarPassword {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);

  cargando = signal(false);
  enviado = signal(false);
  errorEnvio = signal('');

  form = this.fb.nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
  });

  enviar(): void {
    this.errorEnvio.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    const { correo } = this.form.getRawValue();

    this.auth.solicitarRecuperacion(correo).subscribe({
      next: () => {
        this.cargando.set(false);
        this.enviado.set(true);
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