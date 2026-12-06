import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { Navbar } from '../../components/navbar/navbar';
import { Categoria, ETIQUETA_DIFICULTAD, FiltrosCatalogo, RecetaResumen } from '../../models/catalogo';
import { CategoriasService } from '../../services/categorias.service';
import { RecetasService } from '../../services/recetas.service';
import { BuscadorRecetas } from '../../components/buscador-recetas/buscador-recetas';

@Component({
  selector: 'app-catalogo',
  imports: [RouterLink, Navbar, BuscadorRecetas],
  templateUrl: './catalogo.html',
  styleUrl: './catalogo.scss',
})
export class Catalogo implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private recetasService = inject(RecetasService);
  private categoriasService = inject(CategoriasService);

  // Lo que se muestra en pantalla
  recetas = signal<RecetaResumen[]>([]);
  categorias = signal<Categoria[]>([]);
  total = signal(0);
  totalPaginas = signal(1);
  cargando = signal(true);
  error = signal('');

  // Los filtros actuales (se leen de la URL)
  filtros = signal<FiltrosCatalogo>({ q: '', categorias: [], tiempoMax: '', pagina: 1 });

  etiquetaDificultad = ETIQUETA_DIFICULTAD;

  opcionesTiempo = [
    { valor: '', texto: 'Cualquier tiempo' },
    { valor: '15', texto: 'Hasta 15 min' },
    { valor: '30', texto: 'Hasta 30 min' },
    { valor: '45', texto: 'Hasta 45 min' },
    { valor: '60', texto: 'Hasta 1 hora' },
  ];

  ngOnInit(): void {
    this.categoriasService.listar().subscribe({
      next: (lista) => this.categorias.set(lista),
      error: () => this.categorias.set([]),
    });

    this.route.queryParamMap.subscribe((params) => {
      const autorParametro = params.get('autor_id');
      const autorId = Number(autorParametro);

      const autorValido =
        autorParametro !== null &&
        /^[1-9]\d*$/.test(autorParametro) &&
        Number.isSafeInteger(autorId);

      if (autorParametro !== null && !autorValido) {
        this.recetas.set([]);
        this.total.set(0);
        this.totalPaginas.set(1);
        this.error.set('El identificador del autor no es válido.');
        this.cargando.set(false);
        return;
      }

      this.filtros.set({
        q: params.get('q') ?? '',
        categorias: params.getAll('categoria')
          .map(Number)
          .filter((n) => Number.isInteger(n) && n > 0),
        tiempoMax: params.get('tiempo_max') ?? '',
        pagina: Number(params.get('pagina')) || 1,
        autorId: autorValido ? autorId : undefined,
      });

      this.cargarRecetas();
    });
  }

  cargarRecetas(): void {
    this.cargando.set(true);
    this.error.set('');

    this.recetasService.listar(this.filtros()).subscribe({
      next: (pagina) => {
        const ultima = Math.max(1, Math.ceil(pagina.total / pagina.limite));

        if (pagina.items.length === 0 && pagina.total > 0 && this.filtros().pagina > ultima) {
          this.irAPagina(ultima);
          return;
        }

        this.recetas.set(pagina.items);
        this.total.set(pagina.total);
        this.totalPaginas.set(ultima);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar el catálogo');
        this.cargando.set(false);
      },
    });
  }

  private navegar(cambios: Params): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: cambios,
      queryParamsHandling: 'merge',
    });
  }

  buscar(texto: string): void {
    this.navegar({ q: texto.trim() || null, pagina: null });
  }

  cambiarTiempo(valor: string): void {
    this.navegar({ tiempo_max: valor || null, pagina: null });
  }

  alternarCategoria(id: number): void {
    const actuales = this.filtros().categorias;
    const nuevas = actuales.includes(id) ? actuales.filter((c) => c !== id) : [...actuales, id];
    this.navegar({ categoria: nuevas.length ? nuevas : null, pagina: null });
  }

  irAPagina(n: number): void {
    this.navegar({ pagina: n > 1 ? n : null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }


  numerosDePagina(): number[] {
    const actual = this.filtros().pagina;
    const desde = Math.max(1, actual - 2);
    const hasta = Math.min(this.totalPaginas(), actual + 2);
    const numeros: number[] = [];
    for (let n = desde; n <= hasta; n++) numeros.push(n);
    return numeros;
  }

  limpiar(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        autor_id: this.filtros().autorId ?? null,
      },
    });
  }

  hayFiltros(): boolean {
    const f = this.filtros();
    return f.q !== '' || f.categorias.length > 0 || f.tiempoMax !== '';
  }

  nombreCategoria(id: number): string {
    return this.categorias().find((c) => c.id === id)?.nombre ?? 'Categoría';
  }

  textoTiempo(): string {
    const valor = this.filtros().tiempoMax;
    return this.opcionesTiempo.find((o) => o.valor === valor)?.texto ?? `Hasta ${valor} min`;
  }
}