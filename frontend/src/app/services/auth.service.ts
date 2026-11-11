import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { LoginRespuesta, Usuario } from '../models/auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private readonly apiUrl = '/api/auth';

  login(correo: string, contrasena: string): Observable<LoginRespuesta> {
    return this.http
      .post<LoginRespuesta>(`${this.apiUrl}/login`, { correo, contrasena })
      .pipe(
        tap((res) => {
          localStorage.setItem('token', res.token);
          localStorage.setItem('token_expira', String(Date.now() + res.expires_in * 1000));
          localStorage.setItem('usuario', JSON.stringify(res.usuario));
        })
      );
  }

  loginGoogle(credential:string): Observable<LoginRespuesta> {
    return this.http
      .post<LoginRespuesta>(`${this.apiUrl}/google`, { credential })
      .pipe(
        tap((res) => this.guardarSesion(res))
      );
  }

  private guardarSesion(res: LoginRespuesta): void {
    localStorage.setItem('token', res.token);
    localStorage.setItem('token_expira', String(Date.now() + res.expires_in * 1000));
    localStorage.setItem('usuario', JSON.stringify(res.usuario));
  }

  register(datos: {
    correo: string;
    nombre_usuario: string;
    nombre_visible: string;
    contrasena: string;
  }): Observable<{ message: string; usuario: Usuario }> {
    return this.http.post<{ message: string; usuario: Usuario }>(
      `${this.apiUrl}/register`,
      datos
    );
  }

  logout(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('token_expira');
    localStorage.removeItem('usuario');
  }

  usuarioActual(): Usuario | null {
    const datos = localStorage.getItem('usuario');
    
    if (!datos) return null;

    try {
      return JSON.parse(datos) as Usuario;
    } catch {
      return null;
    }
  }
}
