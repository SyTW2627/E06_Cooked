import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { switchMap, of, catchError, finalize, map, tap } from 'rxjs';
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
import { PlanificadorService } from '../../services/planificador.service';
import { Franja, PlatoMenu } from '../../models/planificador';

// Fecha como 'AAAA-MM-DD' en hora local
export function aTexto(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

// Lunes de la semana a la que pertenece la fecha, como 'AAAA-MM-DD'
export function lunesDe(fecha: Date): string {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const diasDesdeLunes = (d.getDay() + 6) % 7; // getDay(): 0 = domingo
  d.setDate(d.getDate() - diasDesdeLunes);
  return aTexto(d);
}

// Cambia a medianoche y sirve para rotar cosas a diario
export function numeroDeDia(fecha: Date): number {
  return Math.floor(
    Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / 86400000
  );
}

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
  private planificadorService = inject(PlanificadorService);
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

  // Franja «Tu semana, a tu gusto»: la semana actual, comidas o cenas
  readonly diasSemana = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SAB', 'DOM'];
  readonly diaActual = ((new Date().getDay() + 6) % 7) + 1; // 1 = lunes
  platosSemana = signal<PlatoMenu[]>([]);
  cargandoSemana = signal(false);
  errorSemana = signal('');
  franjaSemana = signal<Franja>('comida');

  etiquetaFranja = computed(() => (this.franjaSemana() === 'comida' ? 'Comida' : 'Cena'));

  // Un elemento por día con el plato de la franja elegida (o undefined si está vacío)
  diasMenu = computed(() => {
    const franja = this.franjaSemana();
    const platos = this.platosSemana();

    return this.diasSemana.map((nombre, i) => ({
      nombre,
      numero: i + 1,
      plato: platos.find((p) => p.dia === i + 1 && p.franja === franja),
    }));
  });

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
    this.cargarRecetaDelDia();
    this.cargarDespensa();
    this.cargarPreparacionPendiente();
    this.cargarSemana();
  }

  // ---------- Receta del día ----------
  private readonly maxCandidatasRecetaDelDia = 6;

  // Ids de las recetas candidatas: las mejores recomendaciones, o las primeras del catálogo
  private candidatasRecetaDelDia() {
    if (!this.authService.sesionActiva()) return this.idsDelCatalogo();

    return this.recomendacionesService
      .obtener({ limite: this.maxCandidatasRecetaDelDia })
      .pipe(
        catchError(() => of([])),
        map((lista) => (lista as { recetaId: number }[]).map((r) => r.recetaId)),
        switchMap((ids) => (ids.length > 0 ? of(ids) : this.idsDelCatalogo())),
      );
  }

  private idsDelCatalogo() {
    return this.recetasService
      .listar({ q: '', categorias: [], tiempoMax: '', pagina: 1 })
      .pipe(
        map((pagina) =>
          pagina.items.slice(0, this.maxCandidatasRecetaDelDia).map((r) => r.id)
        ),
      );
  }

  // Elige la receta del día (una por día) y la guarda para no cambiarla hasta mañana
  private cargarRecetaDelDia(usarGuardada = true): void {
    const hoy = aTexto(new Date());
    const clave = `receta_del_dia_${this.authService.usuarioActual()?.id ?? 'invitado'}`;

    const guardada = usarGuardada ? this.leerRecetaDelDia(clave) : null;
    const idGuardado = guardada?.dia === hoy ? guardada.id : null;

    const idReceta =
      idGuardado !== null
        ? of<number | null>(idGuardado)
        : this.candidatasRecetaDelDia().pipe(
            map((ids) =>
              ids.length > 0 ? ids[numeroDeDia(new Date()) % ids.length] : null
            ),
            tap((id) => {
              if (id !== null) this.guardarRecetaDelDia(clave, hoy, id);
            }),
          );

    idReceta
      .pipe(switchMap((id) => (id === null ? of(null) : this.recetasService.obtener(id))))
      .subscribe({
        next: (receta) => {
          this.recetaDelDia.set(receta);
          this.cargandoRecetaDelDia.set(false);
        },
        error: () => {
          if (idGuardado !== null) {
            // La receta guardada ya no existe: se elige otra
            localStorage.removeItem(clave);
            this.cargarRecetaDelDia(false);
            return;
          }
          this.cargandoRecetaDelDia.set(false);
        },
      });
  }

  private leerRecetaDelDia(clave: string): { dia: string; id: number } | null {
    try {
      const datos = JSON.parse(localStorage.getItem(clave) ?? 'null');
      return datos && typeof datos.dia === 'string' && Number.isInteger(datos.id)
        ? datos
        : null;
    } catch {
      return null;
    }
  }

  private guardarRecetaDelDia(clave: string, dia: string, id: number): void {
    try {
      localStorage.setItem(clave, JSON.stringify({ dia, id }));
    } catch (error) {
      console.warn('No se pudo guardar la receta del día', error);
    }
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

  // Carga el menú de la semana actual. Sin sesión no hace nada.
  cargarSemana(): void {
    if (!this.conSesion()) return;

    this.cargandoSemana.set(true);
    this.errorSemana.set('');

    this.planificadorService.obtenerMenu(lunesDe(new Date())).pipe(
      takeUntilDestroyed(this.destruccion),
      finalize(() => this.cargandoSemana.set(false)),
    ).subscribe({
      next: (menu) => this.platosSemana.set(menu.platos),
      error: () => this.errorSemana.set('No se pudo cargar tu semana.'),
    });
  }

  // El botón de la franja alterna entre comidas y cenas
  alternarFranja(): void {
    this.franjaSemana.update((f) => (f === 'comida' ? 'cena' : 'comida'));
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