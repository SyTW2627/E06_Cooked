import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { switchMap, of, catchError, finalize } from 'rxjs';
import { Navbar } from '../../components/navbar/navbar';
import { Search } from '../../components/search/search';
import { RecipeCard } from '../../components/recipecard/recipecard';
import { ProgressBar } from '../../components/progressbar/progressbar';
import { RecetasService } from '../../services/recetas.service';
import { Receta } from '../../models/receta';
import { AuthService } from '../../services/auth.service';
import { RecomendacionesService } from '../../services/recomendaciones.services';
import { DespensaService } from '../../services/despensa.service';
import { IngredienteDespensa } from '../../models/despensa';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PreparacionesService } from '../../services/preparaciones.service';
import { ResumenPreparacion } from '../../models/preparacion';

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
  private despensaService = inject(DespensaService);
  private preparacionesService = inject(PreparacionesService);
  private destruccion = inject(DestroyRef);

  nombreUsuario = this.authService.usuarioActual()?.nombre_visible ?? 'Invitado';

  recetaDelDia = signal<Receta | null>(null);
  cargandoRecetaDelDia = signal(true);

  readonly preparacionPendiente = signal<ResumenPreparacion | null>(null);
  readonly cargandoPreparacion = signal(false);
  readonly errorPreparacion = signal('');
  readonly imagenPreparacionFallida = signal(false);

  // Bloque "De tu despensa a tu plato": solo con sesión, como mucho 6 chips y luego "+N".
  readonly maxChipsDespensa = 6;
  conSesion = computed(() => this.authService.sesionActiva());

  readonly preparacionVisible = computed(() =>
    this.conSesion() ? this.preparacionPendiente() : null
  );
  despensa = signal<IngredienteDespensa[]>([]);
  cargandoDespensa = signal(false);
  errorDespensa = signal('');
  chipsDespensa = computed(() => this.despensa().slice(0, this.maxChipsDespensa));
  despensaRestantes = computed(() => Math.max(0, this.despensa().length - this.maxChipsDespensa));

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

    this.cargarDespensa();
    this.cargarPreparacionPendiente();
  }

  // Carga la preparación pendiente del usuario, si existe. Si no hay sesión activa, no hace nada.
  cargarPreparacionPendiente(): void {
    if (this.cargandoPreparacion()) return;

    this.preparacionPendiente.set(null);
    this.errorPreparacion.set('');
    this.imagenPreparacionFallida.set(false);

    if (!this.authService.sesionActiva()) return;

    this.cargandoPreparacion.set(true);

    this.preparacionesService.listarPendientes().pipe(
      takeUntilDestroyed(this.destruccion),
      finalize(() => this.cargandoPreparacion.set(false)),
    ).subscribe({
      next: respuesta => {
        if (this.authService.sesionActiva()) {
          this.preparacionPendiente.set(
            respuesta.preparaciones[0] ?? null
          );
        }
      },
      error: err => {
        if (err.status === 401) {
          this.authService.logout();
          return;
        }

        this.errorPreparacion.set(
          'No se pudo cargar tu preparación pendiente.'
        );
      },
    });
  }

  cargarDespensa(): void {
    if (!this.conSesion()) return;

    this.cargandoDespensa.set(true);
    this.despensaService.listar().subscribe({
      next: (items) => {
        this.despensa.set(items);
        this.errorDespensa.set('');
        this.cargandoDespensa.set(false);
      },
      error: () => {
        this.errorDespensa.set('No se ha podido cargar tu despensa.');
        this.cargandoDespensa.set(false);
      },
    });
  }

  // Si falla, la lista se queda como estaba.
  quitarDeDespensa(ingredienteId: number): void {
    this.despensaService.quitar(ingredienteId).subscribe({
      next: () => {
        this.despensa.update((lista) => lista.filter((i) => i.ingredienteId !== ingredienteId));
        this.errorDespensa.set('');
      },
      error: () => this.errorDespensa.set('No se ha podido actualizar tu despensa.'),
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