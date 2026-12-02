import { Component, ElementRef, OnDestroy, OnInit, inject, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common'; 
import { Router } from '@angular/router';
import { Observable, Subscription, catchError, forkJoin, map, of } from 'rxjs';
import { Navbar } from '../../components/navbar/navbar';
import { Search } from '../../components/search/search';
import { Chip, FilaCategoria, FiltrosRecomendaciones, Recomendacion } from '../../models/recomendacion';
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


  filtrosNutricionales: Chip[] = [
    { id: 'proteina', texto: 'Alta en proteína (≥ 20 g)', filtros: { proteinasMin: 20 } },
    { id: 'hidratos', texto: 'Baja en hidratos (≤ 30 g)', filtros: { hidratosMax: 30 } },
    { id: 'grasas', texto: 'Baja en grasas (≤ 15 g)', filtros: { grasasMax: 15 } },
  ];
  nutricionalesActivos = signal<string[]>([]);


  readonly KCAL_LIMITES = { min: 50, max: 2000 };
  readonly kcalRapidas = [200, 300, 400, 500, 600];
  kcalTexto = signal('');
  kcalMax = signal<number | null>(null);
  errorKcal = signal('');
  private campoKcal = viewChild<ElementRef<HTMLInputElement>>('campoKcal');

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

    const filtros = this.combinarFiltros(chip?.filtros);

    const principal = this.recomendacionesService
      .obtener({ limite: limitePeticion, ...filtros })
      .pipe(map(recortar));

    const filas: Observable<FilaCategoria[]> =
      this.categoriasFavoritas.length === 0
        ? of([] as FilaCategoria[])
        : forkJoin(
            this.categoriasFavoritas.map((cat) =>
              this.recomendacionesService
                .obtener({ limite: limitePeticion, ...filtros, categoria: cat.id })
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


  nutricionalActivo(id: string): boolean {
    return this.nutricionalesActivos().includes(id);
  }

  alternarNutricional(id: string): void {
    this.nutricionalesActivos.update((activos) =>
      activos.includes(id) ? activos.filter((a) => a !== id) : [...activos, id]
    );
    this.cargar();
  }

  textoKcal(): string {
    const kcal = this.kcalMax();
    return kcal === null ? 'Sin límite' : `Hasta ${kcal} kcal por ración`;
  }

  escribirKcal(evento: Event): void {
    this.kcalTexto.set((evento.target as HTMLInputElement).value);
  }

  aplicarKcalEscrita(): void {
    const texto = this.kcalTexto().trim();
    const kcal = Number(texto);
    const { min, max } = this.KCAL_LIMITES;

    if (!/^\d+$/.test(texto) || kcal < min || kcal > max) {
      this.errorKcal.set(`Introduce un número entero entre ${min} y ${max}`);
      return;
    }

    this.errorKcal.set('');
    this.kcalMax.set(kcal);
    this.cargar();
  }

  elegirKcalRapida(kcal: number): void {
    if (this.kcalMax() === kcal) {
      this.quitarKcal();
      return;
    }

    this.rellenarCampoKcal(String(kcal));
    this.errorKcal.set('');
    this.kcalMax.set(kcal);
    this.cargar();
  }

  quitarKcal(): void {
    this.rellenarCampoKcal('');
    this.errorKcal.set('');
    this.kcalMax.set(null);
    this.cargar();
  }

  private rellenarCampoKcal(texto: string): void {
    this.kcalTexto.set(texto);
    const campo = this.campoKcal()?.nativeElement;
    if (campo) campo.value = texto;
  }

  private combinarFiltros(filtrosChip: FiltrosRecomendaciones = {}): FiltrosRecomendaciones {
    const filtros: FiltrosRecomendaciones = { ...filtrosChip };

    for (const nutricional of this.filtrosNutricionales) {
      if (this.nutricionalActivo(nutricional.id)) {
        Object.assign(filtros, nutricional.filtros);
      }
    }

    const kcal = this.kcalMax();
    if (kcal !== null) {
      filtros.kcalMax = filtros.kcalMax === undefined ? kcal : Math.min(filtros.kcalMax, kcal);
    }

    return filtros;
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
