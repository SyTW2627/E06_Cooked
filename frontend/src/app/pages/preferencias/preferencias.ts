import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, forkJoin, map, of, switchMap } from 'rxjs';
import { IngredientesService } from '../../services/ingredientes.service';
import { IngredienteBusqueda } from '../../models/ingredientes';
import { PreferenciasService } from '../../services/preferencias.services';
import { Categoria } from '../../models/preferencias';
import { CategoriasService } from '../../services/categorias.service';

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-preferencias',
  styleUrl: './preferencias.scss',
  templateUrl: './preferencias.html',
})
export class Preferencias implements OnInit{
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private preferenciasService = inject(PreferenciasService);
  private categoriasService = inject(CategoriasService);
  private ingredientesService = inject(IngredientesService);

  // 'registro' (con botón Omitir) o 'perfil' (solo guardar cambios)
  modo: 'registro' | 'perfil' = this.route.snapshot.data['modo'] ?? 'perfil';

  categorias = signal<Categoria[]>([]);
  categoriasElegidas = signal<number[]>([]);
  ingredientesExcluidos = signal<IngredienteBusqueda[]>([]);
  sugerencias = signal<IngredienteBusqueda[]>([]);

  cargando = signal(true);
  guardando = signal(false);
  errorCarga = signal('');
  errorGuardado = signal('');
  guardadoOk = signal(false);

  busqueda = new FormControl('', { nonNullable: true });

  // Solo se puede guardar si la carga salió bien (el PUT reemplaza todo).
  puedeGuardar = computed(
    () => !this.cargando() && !this.errorCarga() && !this.guardando()
  );

  // Las sugerencias sin los ingredientes que ya están elegidos.
  sugerenciasFiltradas = computed(() => {
    const elegidos = new Set(this.ingredientesExcluidos().map((i) => i.id));
    return this.sugerencias().filter((i) => !elegidos.has(i.id));
  });

  constructor() {
    this.busqueda.valueChanges
      .pipe(
        debounceTime(300),
        map((texto) => texto.trim()),
        distinctUntilChanged(),
        switchMap((texto) =>
          texto.length < 2
            ? of([])
            : this.ingredientesService.buscar(texto).pipe(catchError(() => of([])))
        ),
        takeUntilDestroyed()
      )
      .subscribe((resultados) => this.sugerencias.set(resultados));
  }

  ngOnInit(): void {
    forkJoin({
      categorias: this.categoriasService.listar(),
      preferencias: this.preferenciasService.obtener(),
    })
      .pipe(
        switchMap(({ categorias, preferencias }) => {
          const ids = preferencias.ingredientes_excluidos;
          const ingredientes$ = ids.length
            ? this.ingredientesService.porIds(ids)
            : of([]);

          return ingredientes$.pipe(
            map((ingredientes) => ({ categorias, preferencias, ingredientes }))
          );
        })
      )
      .subscribe({
        next: ({ categorias, preferencias, ingredientes }) => {
          this.categorias.set(categorias);
          this.categoriasElegidas.set(preferencias.categorias_favoritas);
          this.ingredientesExcluidos.set(ingredientes);
          this.cargando.set(false);
        },
        error: () => {
          this.errorCarga.set('No se pudieron cargar tus preferencias.');
          this.cargando.set(false);
        },
      });
  }

  estaElegida(id: number): boolean {
    return this.categoriasElegidas().includes(id);
  }

  alternarCategoria(id: number): void {
    this.categoriasElegidas.update((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
    );
  }

 anadirIngrediente(ingrediente: IngredienteBusqueda): void {
  console.log('Ingrediente seleccionado:', ingrediente);

  this.ingredientesExcluidos.update((lista) => {
    const nuevaLista = lista.some((i) => i.id === ingrediente.id)
      ? lista
      : [...lista, ingrediente];

    return nuevaLista;
  });

  this.busqueda.setValue('');
}

  quitarIngrediente(id: number): void {
    this.ingredientesExcluidos.update((lista) => lista.filter((i) => i.id !== id));
  }

  guardar(navegar = false): void {
    if (!this.puedeGuardar()) return;

    this.guardando.set(true);
    this.errorGuardado.set('');
    this.guardadoOk.set(false);

    this.preferenciasService
      .guardar({
        categorias_favoritas: this.categoriasElegidas(),
        ingredientes_excluidos: this.ingredientesExcluidos().map((i) => i.id),
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.guardadoOk.set(true);

          if (navegar) {
            this.router.navigate([
              this.modo === 'perfil' ? '/perfil' : '/',
            ]);
          }
        },
        error: (err: HttpErrorResponse) => {
          this.guardando.set(false);
          this.errorGuardado.set(
            err.error?.error ?? 'No se pudieron guardar tus preferencias.'
          );
        },
      });
  }

  guardarYSalir(): void {
    this.guardar(true);
  }
  
  omitir(): void {
    this.router.navigate(['/']);
  }
}
