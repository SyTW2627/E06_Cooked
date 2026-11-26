import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common'; 
import { Router } from '@angular/router';
import { Observable, Subscription, catchError, forkJoin, map, of } from 'rxjs';
import { Navbar } from '../../components/navbar/navbar';
import { Search } from '../../components/search/search';
import { Chip, FilaCategoria, Recomendacion } from '../../models/recomendacion';
import { CategoriasService } from '../../services/categorias.service';
import { PreferenciasService } from '../../services/preferencias.services';
import { RecomendacionesService } from '../../services/recomendaciones.services';
import { RecetasService } from '../../services/recetas.service';

const LIMITE = 6;
const LIMITE_MAXIMO = 50;

@Component({
  imports: [Navbar, Search, NgTemplateOutlet],
  selector: 'app-recomiendame',
  styleUrl: './recomiendame.scss',
  templateUrl: './recomiendame.html',
})
export class Recomiendame {

  private router = inject(Router);
  private recomendacionesService = inject(RecomendacionesService);
  private preferenciasService = inject(PreferenciasService);
  private categoriasService = inject(CategoriasService);
  private recetasService = inject(RecetasService);

  chips: Chip[] = [
    { id: 'rapido', texto: 'Algo rápido (menos de 30 min)', filtros: { tiempoMax: 30 } },
    { id: 'ligero', texto: 'Recetas ligeras', filtros: { kcalMax: 400 } },
    { id: 'facil', texto: 'Recetas fáciles', filtroLocal: (r) => r.dificultad === 'facil' },
    { id: 'media', texto: 'Recetas de dificultad media', filtroLocal: (r) => r.dificultad === 'media' },
    { id: 'dificil', texto: 'Recetas difíciles', filtroLocal: (r) => r.dificultad === 'dificil' },
    { id: 'mejor-valoradas', texto: 'Recetas mejor valoradas', filtroLocal: (r) => r.valoracion_media >= 4 },
  ];

  recomendaciones = signal<Recomendacion[]>([]);
  filas = signal<FilaCategoria[]>([]);
  chipActivo = signal<string | null>(null);
  cargando = signal(true);
  error = signal('');

  buscando = signal(false);
  errorBusqueda = signal('');

  private categoriasFavoritas: { id: number; nombre: string }[] = [];
  private peticion?: Subscription;

  ngOnInit(): void {
    forkJoin({
      preferencias: this.preferenciasService.obtener(),
      categorias: this.categoriasService.listar(),
    })
      .pipe(catchError(() => of(null)))
      .subscribe((datos) => {
        if (datos) {
          const nombres = new Map(datos.categorias.map((c) => [c.id, c.nombre]));
          this.categoriasFavoritas = datos.preferencias.categorias_favoritas
            .filter((id) => nombres.has(id))
            .map((id) => ({ id, nombre: nombres.get(id)! }));
        }
        this.cargar();
      });
  }

  ngOnDestroy(): void {
    this.peticion?.unsubscribe();
  }

  alternarChip(id: string): void {
    this.chipActivo.update((actual) => (actual === id ? null : id));
    this.cargar();
  }

  cargar(): void {
    this.peticion?.unsubscribe();

    this.cargando.set(true);
    this.error.set('');

    const chip = this.chips.find((c) => c.id === this.chipActivo());
    const filtroLocal = chip?.filtroLocal;

    // Si el filtro lo hace el front, se piden más recetas para que, tras filtrar, queden suficientes.
    const limitePeticion = filtroLocal ? LIMITE_MAXIMO : LIMITE;

    const recortar = (lista: Recomendacion[]) =>
      (filtroLocal ? lista.filter(filtroLocal) : lista).slice(0, LIMITE);

    const principal = this.recomendacionesService
      .obtener({ limite: limitePeticion, ...chip?.filtros })
      .pipe(map(recortar));

    const filas: Observable<FilaCategoria[]> =
      this.categoriasFavoritas.length === 0
        ? of([] as FilaCategoria[])
        : forkJoin(
            this.categoriasFavoritas.map((cat) =>
              this.recomendacionesService
                .obtener({ limite: limitePeticion, ...chip?.filtros, categoria: cat.id })
                .pipe(
                  map((recomendaciones) => ({
                    categoriaId: cat.id,
                    nombre: cat.nombre,
                    recomendaciones: recortar(recomendaciones),
                  })),
                  catchError(() =>
                    of({ categoriaId: cat.id, nombre: cat.nombre, recomendaciones: [] })
                  ),
                )
            )
          ).pipe(
            map((filas) => 
              [...filas]
              .sort(() => Math.random() - 0.5)
              .slice(0, 5)
            )
          );

    this.peticion = forkJoin({ principal: principal, filas: filas }).subscribe({
      next: ({ principal, filas }) => {
        this.recomendaciones.set(principal);
        this.filas.set(filas.filter((f) => f.recomendaciones.length > 0));
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(err.error?.error ?? 'No se pudieron cargar las recomendaciones.');
        this.cargando.set(false);
      },
    });
  }

  onVerReceta(id: number): void {
    this.router.navigate(['/recetas', id]);
  }

  readonly imagenPorDefecto = '/images/receta-sin-imagen.jpg';

  onImagenError(evento: Event): void {
    const img = evento.target as HTMLImageElement;
    // Evita un bucle si la imagen por defecto también falla.
    if (!img.src.endsWith(this.imagenPorDefecto)) {
      img.src = this.imagenPorDefecto;
    }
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
