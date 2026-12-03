import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { RouterLink } from '@angular/router';
import { Navbar } from '../../components/navbar/navbar';
import { IngredienteBusqueda } from '../../models/ingredientes';
import { IngredienteDespensa, RecetaDespensa } from '../../models/despensa';
import { UNIDADES } from '../../models/unidades';
import { DespensaService } from '../../services/despensa.service';
import { IngredientesService } from '../../services/ingredientes.service';

@Component({
  imports: [ReactiveFormsModule, RouterLink, Navbar],
  selector: 'app-despensa',
  styleUrl: './despensa.scss',
  templateUrl: './despensa.html',
})
export class Despensa implements OnInit {
  private despensaService = inject(DespensaService);
  private ingredientesService = inject(IngredientesService);

  unidades = UNIDADES;

  items = signal<IngredienteDespensa[]>([]);
  cargando = signal(true);
  errorCarga = signal('');
  errorAccion = signal('');

  filtro = signal('');
  itemsFiltrados = computed(() => {
    const texto = this.filtro().trim().toLowerCase();
    return this.items().filter((i) => i.nombre.toLowerCase().includes(texto));
  });

  mostrarAnadir = signal(false);
  busquedaCatalogo = new FormControl('', { nonNullable: true });
  sugerencias = signal<IngredienteBusqueda[]>([]);
  sugerenciasFiltradas = computed(() => {
    const tengo = new Set(this.items().map((i) => i.ingredienteId));
    return this.sugerencias().filter((s) => !tengo.has(s.id));
  });
  elegido = signal<IngredienteBusqueda | null>(null);
  nuevaCantidad = signal('');
  nuevaUnidad = signal('');

  editandoId = signal<number | null>(null);
  edicionCantidad = signal('');
  edicionUnidad = signal('');

  racionesCocinar = signal(2);
  recetas = signal<RecetaDespensa[]>([]);
  errorRecetas = signal('');
  tienesTodo = computed(() => this.recetas().filter((r) => r.tieneTodo));
  conUnPocoMas = computed(() => this.recetas().filter((r) => !r.tieneTodo));

  cargandoRecetas = signal(true);
  verTodasRecetas = signal(false);
  conUnPocoMasVisibles = computed(() =>
    this.verTodasRecetas() ? this.conUnPocoMas() : this.conUnPocoMas().slice(0, 4)
  );

  anadiendoId = signal<number | null>(null);
  anadidasALaCompra = signal<number[]>([]);
  mensajeCompra = signal('');

  constructor() {
    this.busquedaCatalogo.valueChanges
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
    this.despensaService.listar().subscribe({
      next: (items) => {
        this.items.set(items);
        this.cargando.set(false);
      },
      error: () => {
        this.errorCarga.set('No se pudo cargar tu despensa.');
        this.cargando.set(false);
      },
    });
    this.cargarRecetas();
  }

  cargarRecetas(): void {
    this.cargandoRecetas.set(true);
    this.despensaService.recetas(this.racionesCocinar()).subscribe({
      next: (recetas) => {
        this.recetas.set(recetas);
        this.errorRecetas.set('');
        this.cargandoRecetas.set(false);
      },
      error: () => {
        this.errorRecetas.set('No se pudieron cargar las recetas.');
        this.cargandoRecetas.set(false);
      },
    });
  }

  anadirALaCompra(receta: RecetaDespensa): void {
    if (this.anadiendoId() !== null || this.anadidasALaCompra().includes(receta.id)) return;

    this.anadiendoId.set(receta.id);
    this.errorAccion.set('');
    this.mensajeCompra.set('');

    this.despensaService.anadirFaltanALaCompra(receta.id, this.racionesCocinar()).subscribe({
      next: () => {
        this.anadiendoId.set(null);
        this.anadidasALaCompra.update((ids) => [...ids, receta.id]);
        this.mensajeCompra.set('Añadido a tu lista. Si regeneras la lista en el planificador, se recalculará.');
      },
      error: (err: HttpErrorResponse) => {
        this.anadiendoId.set(null);
        this.mostrarError(err, 'No se pudo añadir a la lista de la compra.');
      },
    });
  }

  cambiarRacionesCocinar(paso: number): void {
    this.racionesCocinar.set(Math.min(100, Math.max(1, this.racionesCocinar() + paso)));
    this.cargarRecetas();
  }

  textoFaltanReceta(receta: RecetaDespensa): string {
    const total = receta.faltan.length;
    const nombres = receta.faltan.slice(0, 3).map((f) => f.nombre).join(', ');
    const resto = total > 3 ? ` y ${total - 3} más` : '';
    const inicio = total === 1 ? 'Te falta 1 ingrediente' : `Te faltan ${total} ingredientes`;
    return `${inicio}: ${nombres}${resto}`;
  }

  textoCantidad(item: IngredienteDespensa): string {
    if (item.cantidad === null) return 'Sin cantidad';
    return `${String(item.cantidad).replace('.', ',')} ${item.unidad}`;
  }

  alternarAnadir(): void {
    this.mostrarAnadir.update((v) => !v);
    this.errorAccion.set('');
  }

  elegir(ingrediente: IngredienteBusqueda): void {
    this.elegido.set(ingrediente);
    this.busquedaCatalogo.setValue('');
    this.sugerencias.set([]);
  }

  anadir(): void {
    const elegido = this.elegido();
    if (!elegido) return;

    const datos = this.leerCantidadUnidad(this.nuevaCantidad(), this.nuevaUnidad());
    if (!datos) return;

    this.errorAccion.set('');
    this.despensaService.anadir({ ingredienteId: elegido.id, ...datos }).subscribe({
      next: (ingrediente) => {
        this.items.update((lista) => [...lista, ingrediente]);
        this.elegido.set(null);
        this.nuevaCantidad.set('');
        this.nuevaUnidad.set('');
        this.cargarRecetas();
      },
      error: (err: HttpErrorResponse) => this.mostrarError(err, 'No se pudo añadir el ingrediente.'),
    });
  }

  empezarEdicion(item: IngredienteDespensa): void {
    this.editandoId.set(item.ingredienteId);
    this.edicionCantidad.set(item.cantidad === null ? '' : String(item.cantidad));
    this.edicionUnidad.set(item.unidad ?? '');
    this.errorAccion.set('');
  }

  cancelarEdicion(): void {
    this.editandoId.set(null);
  }

  guardarEdicion(): void {
    const id = this.editandoId();
    if (id === null) return;

    const datos = this.leerCantidadUnidad(this.edicionCantidad(), this.edicionUnidad());
    if (!datos) return;

    this.despensaService.actualizar(id, datos).subscribe({
      next: (actualizado) => {
        this.items.update((lista) => lista.map((i) => (i.ingredienteId === id ? actualizado : i)));
        this.editandoId.set(null);
        this.cargarRecetas();
      },
      error: (err: HttpErrorResponse) => this.mostrarError(err, 'No se pudo guardar el cambio.'),
    });
  }

  quitar(ingredienteId: number): void {
    this.errorAccion.set('');
    this.despensaService.quitar(ingredienteId).subscribe({
      next: () => {
        this.items.update((lista) => lista.filter((i) => i.ingredienteId !== ingredienteId));
        this.cargarRecetas();
      },
      error: (err: HttpErrorResponse) => this.mostrarError(err, 'No se pudo quitar el ingrediente.'),
    });
  }

  private leerCantidadUnidad(cantidadTexto: string, unidad: string) {
    const texto = cantidadTexto.trim().replace(',', '.');
    if (texto === '' && unidad === '') return { cantidad: null, unidad: null };
    if (texto === '' || unidad === '') {
      this.errorAccion.set('Indica cantidad y unidad, o deja las dos vacías.');
      return null;
    }
    return { cantidad: Number(texto), unidad };
  }

  private mostrarError(err: HttpErrorResponse, porDefecto: string): void {
    this.errorAccion.set(err.error?.error ?? porDefecto);
  }
}
