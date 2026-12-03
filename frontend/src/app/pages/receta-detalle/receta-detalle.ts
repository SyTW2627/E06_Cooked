import {
  Component,
  OnInit,
  inject,
  signal,
  DestroyRef,
  ElementRef,
  ViewChild,
  Injector,
  afterNextRender,
} from '@angular/core';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { Navbar } from '../../components/navbar/navbar';
import { IngredienteReceta, Receta } from '../../models/receta';
import { RecetasService } from '../../services/recetas.service';
import { Resenas } from '../../components/resenas/resenas';

import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, finalize } from 'rxjs';
import { RecetasGuardadasService } from '../../services/recetas-guardadas.service';
import { AuthService } from '../../services/auth.service';
import { DespensaService } from '../../services/despensa.service';
import { Disponibilidad, FaltaIngrediente } from '../../models/despensa';
import { CompartirReceta } from '../../components/compartir-receta/compartir-receta';
import { IndicadorAfinidad } from '../../components/indicador-afinidad/indicador-afinidad';



@Component({
  selector: 'app-receta-detalle',
  imports: [RouterLink, Navbar, Resenas, CompartirReceta, IndicadorAfinidad],
  templateUrl: './receta-detalle.html',
  styleUrl: './receta-detalle.scss',
})
export class RecetaDetalle implements OnInit {
  private route = inject(ActivatedRoute);
  private recetasService = inject(RecetasService);
  private readonly biblioteca = inject(RecetasGuardadasService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly despensa = inject(DespensaService);
  private readonly destruccion = inject(DestroyRef);

  private readonly injector = inject(Injector);

  @ViewChild('seccionResenas')
  set seccionResenas(elemento: ElementRef<HTMLElement> | undefined) {
    if (!elemento || this.route.snapshot.fragment !== 'resenas') {
      return;
    }

    afterNextRender(() => {
      elemento.nativeElement.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, { injector: this.injector });
  }

  readonly guardandoReceta = signal(false);
  readonly comprobandoBiblioteca = signal(false);
  readonly recetaGuardada = signal(false);
  readonly errorGuardado = signal('');
  readonly mensajeGuardado = signal('');
  receta = signal<Receta | null>(null);
  cargando = signal(true);
  error = signal('');

  racionesElegidas = signal<number | null>(null);

  readonly disponibilidad = signal<Disponibilidad | null>(null);
  private peticionDisponibilidad?: Subscription;

  readonly anadiendoALaCompra = signal(false);
  readonly anadidaALaCompra = signal(false);
  readonly mensajeCompra = signal('');
  readonly errorCompra = signal('');

  dificultades: Record<string, string> = {
    facil: 'Fácil',
    media: 'Media',
    dificil: 'Difícil',
  };

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    this.recetasService.obtener(id).subscribe({
      next: (receta) => {
        this.receta.set(receta);
        this.cargando.set(false);
        this.comprobarBiblioteca(receta.id);
        this.cargarDisponibilidad(receta);
      },
      error: (err) => {
        this.error.set(err.status === 404 ? 'Receta no encontrada' : 'No se pudo cargar la receta');
        this.cargando.set(false);
      },
    });
  }

  actualizarValoracion(): void {
    const actual = this.receta();
    if (!actual) return;

    this.recetasService.obtener(actual.id).subscribe({
      next: (receta) => this.receta.set(receta),
    });
  }

  raciones(r: Receta): number {
    return this.racionesElegidas() ?? r.raciones;
  }

  cambiarRaciones(r: Receta, paso: number): void {
    this.racionesElegidas.set(Math.min(100, Math.max(1, this.raciones(r) + paso)));
    this.cargarDisponibilidad(r);
  }

  cargarDisponibilidad(r: Receta): void {
    if (!localStorage.getItem('token')) return;

    this.peticionDisponibilidad?.unsubscribe();
    this.peticionDisponibilidad = this.despensa
      .disponibilidadReceta(r.id, this.raciones(r))
      .pipe(takeUntilDestroyed(this.destruccion))
      .subscribe({
        next: (disponibilidad) => this.disponibilidad.set(disponibilidad),
        error: () => this.disponibilidad.set(null),
      });
  }

  estadoIngrediente(i: IngredienteReceta): 'completo' | 'parcial' | 'no' {
    const d = this.disponibilidad();
    if (!d?.tiene.includes(i.id)) return 'no';
    return d.faltan.some((f) => f.ingredienteId === i.id) ? 'parcial' : 'completo';
  }

  textoFaltaIngrediente(i: IngredienteReceta): string {
    const falta = this.disponibilidad()?.faltan.find((f) => f.ingredienteId === i.id);
    return falta ? `Te faltan ${this.cantidadFalta(falta)}` : '';
  }

  textoFaltan(): string {
    const d = this.disponibilidad();
    if (!d) return '';
    if (d.tieneTodo) return 'Tienes todo';

    const partes = d.faltan.map((f) => `${this.cantidadFalta(f)} de ${f.nombre}`);
    const ultima = partes.pop();
    return partes.length === 0 ? `Te faltan ${ultima}` : `Te faltan ${partes.join(', ')} y ${ultima}`;
  }

  private cantidadFalta(f: FaltaIngrediente): string {
    return `${f.cantidad.toLocaleString('es-ES', { maximumFractionDigits: 2 })} ${f.unidad}`;
  }

  anadirALaCompra(r: Receta): void {
    if (this.anadiendoALaCompra() || this.anadidaALaCompra()) return;

    this.anadiendoALaCompra.set(true);
    this.errorCompra.set('');

    this.despensa.anadirFaltanALaCompra(r.id, this.raciones(r)).subscribe({
      next: () => {
        this.anadiendoALaCompra.set(false);
        this.anadidaALaCompra.set(true);
        this.mensajeCompra.set('Añadido a tu lista. Si regeneras la lista en el planificador, se recalculará.');
      },
      error: () => {
        this.anadiendoALaCompra.set(false);
        this.errorCompra.set('No se pudo añadir a la lista de la compra.');
      },
    });
  }

  cantidad(i: IngredienteReceta, r: Receta): string {
    if (i.cantidad === null) return '';
    const escalada = (i.cantidad * this.raciones(r)) / r.raciones;
    const numero = escalada.toLocaleString('es-ES', { maximumFractionDigits: 1 });
    return `${numero} ${i.unidad ?? ''}`.trim();
  }

  nutrientes(r: Receta): { etiqueta: string; texto: string }[] {
    const p = r.nutricion.por_racion;
    const dato = (v: number | null, unidad = '') =>
      v === null ? '–' : `~${v.toLocaleString('es-ES')}${unidad}`;

    return [
      { etiqueta: 'kcal', texto: dato(p.kcal) },
      { etiqueta: 'proteínas', texto: dato(p.proteinas_g, ' g') },
      { etiqueta: 'hidratos', texto: dato(p.hidratos_g, ' g') },
      { etiqueta: 'grasas', texto: dato(p.grasas_g, ' g') },
    ];
  }

  guardarEnBiblioteca(): void {
    const receta = this.receta();

    if (!receta || this.comprobandoBiblioteca() || this.guardandoReceta() || this.recetaGuardada()) {
      return;
    }

    if (!localStorage.getItem('token')) {
      void this.router.navigate(['/login']);
      return;
    }

    this.guardandoReceta.set(true);
    this.errorGuardado.set('');
    this.mensajeGuardado.set('');

    this.biblioteca.guardar(receta.id)
      .pipe(
        takeUntilDestroyed(this.destruccion),
        finalize(() => this.guardandoReceta.set(false))
      )
      .subscribe({
        next: () => {
          this.recetaGuardada.set(true);
          this.mensajeGuardado.set(
            'Receta añadida a tus pendientes.'
          );
        },
        error: (error: HttpErrorResponse) => {
          if (error.status === 401) {
            this.auth.logout();
            void this.router.navigate(['/login']);
            return;
          }

          if (error.status === 409) {
            this.recetaGuardada.set(true);
            this.mensajeGuardado.set(
              'Esta receta ya está en tu biblioteca. Conservamos su estado.'
            );
            return;
          }

          const mensaje = error.error?.error;

          this.errorGuardado.set(
            typeof mensaje === 'string'
              ? mensaje
              : 'No se ha podido guardar la receta. Inténtalo de nuevo.'
          );
        },
      });
  }

  esAutor(): boolean {
    const usuario = this.auth.usuarioActual();
    const receta = this.receta();

    return this.auth.sesionActiva()
      && usuario !== null
      && receta?.autor.id != null
      && Number(usuario.id) === Number(receta.autor.id);
  }

  comprobarBiblioteca(recetaId: number): void {
    if (!localStorage.getItem('token')) {
      return;
    }

    this.comprobandoBiblioteca.set(true);
    this.errorGuardado.set('');

    this.biblioteca.listar()
      .pipe(
        takeUntilDestroyed(this.destruccion),
        finalize(() => this.comprobandoBiblioteca.set(false))
      )
      .subscribe({
        next: respuesta => {
          this.recetaGuardada.set(
            respuesta.recetas.some(receta => receta.id === recetaId)
          );
        },
        error: (error: HttpErrorResponse) => {
          if (error.status === 401) {
            this.auth.logout();
            this.recetaGuardada.set(false);
            return;
          }

          this.errorGuardado.set(
            'No se pudo comprobar si esta receta está guardada.'
          );
        },
      });
  }

}