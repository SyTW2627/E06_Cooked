import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Params, Router, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import {
  Categoria, ETIQUETA_DIFICULTAD, FiltrosCatalogo, Pagina, RecetaResumen,
} from '../../models/catalogo';
import { CategoriasService } from '../../services/categorias.service';
import { RecetasService } from '../../services/recetas.service';

interface Estado {
  cargando: boolean;
  error: string | null;
  datos: Pagina<RecetaResumen> | null;
}

// Convierte los parámetros de la URL en un objeto de filtros limpio
function leerFiltros(p: ParamMap): FiltrosCatalogo {
  return {
    q: p.get('q') ?? '',
    categorias: p.getAll('categoria').map(Number).filter((n) => Number.isInteger(n) && n > 0),
    tiempoMax: p.get('tiempo_max') ?? '',
    pagina: Number(p.get('pagina')) || 1,
  };
}

@Component({
  selector: 'app-catalogo',
  imports: [RouterLink],
  templateUrl: './catalogo.html',
  styleUrl: './catalogo.scss',
})
export class Catalogo {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private recetas = inject(RecetasService);

  readonly etiquetaDificultad = ETIQUETA_DIFICULTAD;
  readonly opcionesTiempo = [
    { valor: '', texto: 'Cualquier tiempo' },
    { valor: '15', texto: 'Hasta 15 min' },
    { valor: '30', texto: 'Hasta 30 min' },
    { valor: '45', texto: 'Hasta 45 min' },
    { valor: '60', texto: 'Hasta 1 hora' },
  ];

  readonly categorias = toSignal(
    inject(CategoriasService).listar().pipe(catchError(() => of([] as Categoria[]))),
    { initialValue: [] as Categoria[] }, 
  );

  private readonly filtros$ = this.route.queryParamMap.pipe(map(leerFiltros));

  // Los filtros actuales, para pintar los controles
  readonly filtros = toSignal(this.filtros$, { requireSync: true });

  // El resultado del listado: se vuelve a pedir cada vez que cambian los filtros
  readonly estado = toSignal(
    this.filtros$.pipe(
      switchMap((f) =>
        this.recetas.listar(f).pipe(
          map((datos): Estado => ({ cargando: false, error: null, datos })),
          catchError(() =>
            of<Estado>({ cargando: false, error: 'No se pudo cargar el catálogo', datos: null }),
          ),
          startWith<Estado>({ cargando: true, error: null, datos: null }),
        ),
      ),
    ),
    { initialValue: { cargando: true, error: null, datos: null } as Estado },
  );

  // Cambiar un filtro = cambiar la URL. Con 'merge' se conservan los demás parámetros,
  // y un valor null elimina ese parámetro de la URL.
  private navegar(cambios: Params) {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: cambios,
      queryParamsHandling: 'merge',
    });
  }

  // Todo cambio de filtro vuelve a la página 1 (pagina: null)
  buscar(texto: string) {
    this.navegar({ q: texto.trim() || null, pagina: null });
  }

  cambiarTiempo(valor: string) {
    this.navegar({ tiempo_max: valor || null, pagina: null });
  }

  alternarCategoria(id: number) {
    const actuales = this.filtros().categorias;
    const nuevas = actuales.includes(id) ? actuales.filter((c) => c !== id) : [...actuales, id];
    this.navegar({ categoria: nuevas.length ? nuevas : null, pagina: null });
  }

  irAPagina(n: number) {
    this.navegar({ pagina: n > 1 ? n : null });
  }

  limpiar() {
    this.router.navigate([], { relativeTo: this.route }); // sin queryParams: los descarta todos
  }

  totalPaginas(d: Pagina<RecetaResumen>) {
    return Math.max(1, Math.ceil(d.total / d.limite));
  }
}