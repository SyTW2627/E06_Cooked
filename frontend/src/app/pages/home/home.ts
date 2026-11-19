import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { switchMap, of, catchError } from 'rxjs';
import { Navbar } from '../../components/navbar/navbar';
import { Search } from '../../components/search/search';
import { RecipeCard } from '../../components/recipecard/recipecard';
import { ProgressBar } from '../../components/progressbar/progressbar';
import { RecetasService } from '../../services/recetas.service';
import { Receta } from '../../models/receta';
import { AuthService } from '../../services/auth.service';
import { RecomendacionesService } from '../../services/recomendaciones.services';

@Component({
  imports: [RouterLink, Navbar, Search, RecipeCard, ProgressBar],
  selector: 'app-home',
  styleUrl: './home.scss',
  templateUrl: './home.html',
})
export class Home implements OnInit {
  private router = inject(Router);
  private recetasService = inject(RecetasService);
  private authService = inject(AuthService);
  private recomendacionesService = inject(RecomendacionesService);

  nombreUsuario = this.authService.usuarioActual()?.nombre_visible ?? 'Invitado';

  recetaDelDia = signal<Receta | null>(null);
  cargandoRecetaDelDia = signal(true);

  currentStep = 3;
  totalSteps = 7;

  buscando = signal(false);
  errorBusqueda = signal('');

  private mejorValorada() {
    return this.recetasService
      .listar({ q: '', categorias: [], tiempoMax: '', pagina: 1 })
      .pipe(
        switchMap((pagina) =>
          pagina.items.length > 0
            ? this.recetasService.obtener(pagina.items[0].id)
            : of(null)
        ),
      );
  }

  ngOnInit(): void {
    const receta = this.authService.sesionActiva()
      ? this.recomendacionesService.obtener({ limite: 1 }).pipe(
          catchError(() => of([])),
          switchMap((lista) =>
            lista.length > 0
              ? this.recetasService.obtener(lista[0].recetaId)
              : this.mejorValorada()
          ),
        )
      : this.mejorValorada();

    receta.subscribe({
      next: (receta) => {
        this.recetaDelDia.set(receta);
        this.cargandoRecetaDelDia.set(false);
      },
      error: () => {
        this.cargandoRecetaDelDia.set(false);
      },
    });
  }

  onVerReceta(id: number): void {
    this.router.navigate(['/recetas', id]);
  }

  onFavoritoCambiado(evento: { id: number; favorita: boolean }): void {
    // Sin endpoint de favoritos todavía; placeholder
    console.log('Favorito cambiado:', evento);
  }

  buscar(texto: string): void {
    this.buscando.set(true);
    this.errorBusqueda.set('');

    this.recetasService.listar({
      q: texto,
      categorias: [],
      tiempoMax: '',
      pagina: 1,
    }).subscribe({
      next: (pagina) => {
        this.buscando.set(false);

        if (pagina.total === 0) {
          this.errorBusqueda.set('No se encontraron recetas con ese nombre.');
          return;
        }

        if (pagina.total === 1) {
          const receta = pagina.items[0];
          this.router.navigate(['/recetas', receta.id]);
          return;
        }

        this.router.navigate(['/recetas'], { queryParams: { q: texto } });
      },
      error: () => {
        this.buscando.set(false);
        this.errorBusqueda.set('No se pudo realizar la búsqueda.');
      },
    });
  }
}