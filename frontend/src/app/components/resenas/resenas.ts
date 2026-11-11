import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Usuario } from '../../models/auth';
import { Resena } from '../../models/resena';
import { ResenasService } from '../../services/resenas.service';

@Component({
  selector: 'app-resenas',
  imports: [RouterLink],
  templateUrl: './resenas.html',
  styleUrl: './resenas.scss',
})
export class Resenas implements OnInit {
  private resenasService = inject(ResenasService);

  recetaId = input.required<number>();
  autorId = input<number | null>(null);

  cambio = output<void>();

  resenas = signal<Resena[]>([]);
  total = signal(0);
  totalPaginas = signal(1);
  pagina = signal(1);
  cargando = signal(true);
  error = signal('');
  orden = signal<'recientes' | 'valoradas'>('recientes');
  distribucion = signal<number[]>([0, 0, 0, 0, 0]);
  estrellasDesglose = [5, 4, 3, 2, 1]; 

  miResena = signal<Resena | null>(null);
  miCargada = signal(false);
  editando = signal(false);

  // formulario
  numeros = [1, 2, 3, 4, 5];
  puntuacion = signal(0);
  texto = signal('');
  enviando = signal(false);
  errorForm = signal('');

  usuario = signal<Usuario | null>(null);

  ngOnInit(): void {
    this.usuario.set(this.leerUsuario());
    this.cargar();
    this.cargarMiResena();
  }

  private leerUsuario(): Usuario | null {
    const expira = Number(localStorage.getItem('token_expira'));
    if (!localStorage.getItem('token') || Date.now() >= expira) return null;
    try {
      return JSON.parse(localStorage.getItem('usuario') ?? 'null');
    } catch {
      return null;
    }
  }

  esAutor(): boolean {
    return this.usuario()?.id === this.autorId();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set('');

    this.resenasService.listar(this.recetaId(), this.pagina(), 5, this.orden()).subscribe({
      next: (pagina) => {
        this.resenas.set(pagina.items);
        this.total.set(pagina.total);
        this.distribucion.set(pagina.distribucion);
        this.totalPaginas.set(Math.max(1, Math.ceil(pagina.total / pagina.limite)));
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar las reseñas');
        this.cargando.set(false);
      },
    });
  }

  cargarMiResena(pagina = 1): void {
    const yo = this.usuario();
    if (yo === null || this.esAutor()) return;

    this.resenasService.listar(this.recetaId(), pagina, 50).subscribe({
      next: (resultado) => {
        const mia = resultado.items.find((r) => r.usuario_id === yo.id);

        if (mia) {
          this.miResena.set(mia);
          this.miCargada.set(true);
        } else if (pagina * resultado.limite < resultado.total) {
          this.cargarMiResena(pagina + 1); 
        } else {
          this.miResena.set(null);
          this.miCargada.set(true);
        }
      },
      error: () => this.miCargada.set(true),
    });
  }

  irAPagina(n: number): void {
    this.pagina.set(n);
    this.cargar();
  }

  numerosDePagina(): number[] {
    const total = this.totalPaginas();
    const actual = this.pagina();

    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

    const visibles = [...new Set([1, total, actual - 1, actual, actual + 1])]
      .filter((n) => n >= 1 && n <= total)
      .sort((a, b) => a - b);

    const resultado: number[] = [];
    visibles.forEach((n, i) => {
      const anterior = visibles[i - 1];
      if (i > 0 && n - anterior === 2) resultado.push(anterior + 1); 
      else if (i > 0 && n - anterior > 2) resultado.push(0); 
      resultado.push(n);
    });
    return resultado;
  }
  cambiarOrden(orden: 'recientes' | 'valoradas'): void {
    if (this.orden() === orden) return;
    this.orden.set(orden);
    this.irAPagina(1);
  }

  porcentaje(estrellas: number): number {
    const total = this.total();
    return total === 0 ? 0 : Math.round((this.distribucion()[estrellas - 1] * 100) / total);
  }

  editar(): void {
    const mia = this.miResena();
    if (!mia) return;

    this.puntuacion.set(mia.puntuacion);
    this.texto.set(mia.comentario ?? '');
    this.errorForm.set('');
    this.editando.set(true);
  }

  cancelarEdicion(): void {
    this.editando.set(false);
    this.puntuacion.set(0);
    this.texto.set('');
    this.errorForm.set('');
  }

  enviar(): void {
    this.errorForm.set('');

    if (this.puntuacion() < 1) {
      this.errorForm.set('Elige una puntuación de 1 a 5 estrellas.');
      return;
    }

    this.enviando.set(true);
    this.resenasService.guardar(this.recetaId(), this.puntuacion(), this.texto()).subscribe({
      next: () => {
        this.enviando.set(false);
        this.editando.set(false);
        this.puntuacion.set(0);
        this.texto.set('');
        this.cargarMiResena();
        this.irAPagina(1);
        this.cambio.emit();
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        if (err.status === 401) {
          this.usuario.set(null);
          this.errorForm.set('Tu sesión ha caducado. Inicia sesión de nuevo.');
        } else {
          this.errorForm.set(err.error?.error ?? 'No se pudo guardar la reseña.');
        }
      },
    });
  }

  eliminar(): void {
    if (!confirm('¿Borrar tu reseña?')) return;

    this.resenasService.eliminar(this.recetaId()).subscribe({
      next: () => {
        this.miResena.set(null);
        this.editando.set(false);
        this.irAPagina(1);
        this.cambio.emit();
      },
      error: () => this.error.set('No se pudo borrar la reseña'),
    });
  }

  estrellas(n: number): string {
    return '★'.repeat(n) + '☆'.repeat(5 - n);
  }

  fecha(iso: string): string {
    return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  }
}