import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Navbar } from '../../components/navbar/navbar';
import { Categoria } from '../../models/catalogo';
import { CategoriasService } from '../../services/categorias.service';
import { RecetasService } from '../../services/recetas.service';
import { NuevaReceta } from '../../models/nueva-receta';

interface FilaIngrediente {
  nombre: string;
  cantidad: string;
  unidad: string;
}

@Component({
  selector: 'app-crear-receta',
  imports: [RouterLink, Navbar],
  templateUrl: './crear-receta.html',
  styleUrl: './crear-receta.scss',
})
export class CrearReceta implements OnInit, OnDestroy {
  private router = inject(Router);
  private recetasService = inject(RecetasService);
  private categoriasService = inject(CategoriasService);
  private route = inject(ActivatedRoute);

  idEdicion: number | null = null;
  edicionCargada = signal(false);

  haySesion = signal(false);
  categorias = signal<Categoria[]>([]);

  titulo = signal('');
  descripcion = signal('');
  raciones = signal('2');
  tiempo = signal('30');
  dificultad = signal('facil');
  categoriasElegidas = signal<number[]>([]);
  pasos = signal<string[]>(['']);
  ingredientes = signal<FilaIngrediente[]>([{ nombre: '', cantidad: '', unidad: 'g' }]);

  enviando = signal(false);
  error = signal('');

  // Imagen de la receta
  imagen = signal<File | null>(null);
  vistaPrevia = signal('');
  errorImagen = signal('');

  recetaCreadaId = signal<number | null>(null);

  opcionesDificultad = [
    { valor: 'facil', texto: 'Fácil' },
    { valor: 'media', texto: 'Media' },
    { valor: 'dificil', texto: 'Difícil' },
  ];

  // Las unidades que procesa el back
  unidades = ['g', 'kg', 'ml', 'l', 'cda', 'cdta', 'ud'];

  ngOnInit(): void {
    this.haySesion.set(this.sesionActiva());

    this.categoriasService.listar().subscribe({
      next: (lista) => this.categorias.set(lista),
      error: () => this.categorias.set([]),
    });


    const id = this.route.snapshot.paramMap.get('id');

    if (id !== null) {
      this.idEdicion = Number(id);

      this.recetasService.obtener(this.idEdicion).subscribe({
        next: receta => {
          this.titulo.set(receta.titulo);
          this.descripcion.set(receta.descripcion ?? '');
          this.raciones.set(String(receta.raciones));
          this.tiempo.set(String(receta.tiempo_preparacion_min));
          this.dificultad.set(receta.dificultad);

          this.categoriasElegidas.set(
            receta.categorias.map(c => Number(c.id))
          );

          this.pasos.set(
            receta.pasos.map(p => p.instruccion)
          );

          this.ingredientes.set(
            receta.ingredientes.map(i => ({
              nombre: i.nombre,
              cantidad: i.cantidad === null ? '' : String(i.cantidad),
              unidad: i.unidad ?? '',
            }))
          );

          this.edicionCargada.set(true);
        },
        error: () => {
          this.error.set('No se pudo cargar la receta para editarla.');
        },
      });
    }
  }

  ngOnDestroy(): void {
    this.quitarImagen();
  }

  // comprueba sesion
  private sesionActiva(): boolean {
    const expira = Number(localStorage.getItem('token_expira'));
    return !!localStorage.getItem('token') && Date.now() < expira;
  }

  // Categorías
  alternarCategoria(id: number): void {
    this.categoriasElegidas.update((lista) =>
      lista.includes(id) ? lista.filter((c) => c !== id) : [...lista, id],
    );
  }

  // Pasos
  cambiarPaso(i: number, texto: string): void {
    this.pasos.update((lista) => lista.map((p, n) => (n === i ? texto : p)));
  }

  anadirPaso(): void {
    this.pasos.update((lista) => [...lista, '']);
  }

  quitarPaso(i: number): void {
    this.pasos.update((lista) => lista.filter((_, n) => n !== i));
  }

  // Ingredientes 
  cambiarIngrediente(i: number, campo: keyof FilaIngrediente, valor: string): void {
    this.ingredientes.update((lista) => lista.map((f, n) => (n === i ? { ...f, [campo]: valor } : f)));
  }

  anadirIngrediente(): void {
    this.ingredientes.update((lista) => [...lista, { nombre: '', cantidad: '', unidad: 'g' }]);
  }

  quitarIngrediente(i: number): void {
    this.ingredientes.update((lista) => lista.filter((_, n) => n !== i));
  }

  // Imagen 
  elegirImagen(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = ''; 
    if (!archivo) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type)) {
      this.errorImagen.set('Selecciona una imagen JPG, PNG o WebP.');
      return;
    }
    if (archivo.size > 5 * 1024 * 1024) {
      this.errorImagen.set('La imagen no puede superar los 5 MB.');
      return;
    }

    this.quitarImagen();
    this.imagen.set(archivo);
    this.vistaPrevia.set(URL.createObjectURL(archivo)); 
  }

  quitarImagen(): void {
    const url = this.vistaPrevia();
    if (url) URL.revokeObjectURL(url); 
    this.imagen.set(null);
    this.vistaPrevia.set('');
    this.errorImagen.set('');
  }

  //  Envío 
  private fallo(mensaje: string): null {
    this.error.set(mensaje);
    return null;
  }

  private preparar(): NuevaReceta | null {
    const titulo = this.titulo().trim();
    if (titulo === '') return this.fallo('El título es obligatorio.');
    if (titulo.length > 200) return this.fallo('El título puede tener 200 caracteres como máximo.');

    const raciones = Number(this.raciones());
    if (this.raciones().trim() === '' || !Number.isInteger(raciones) || raciones < 1 || raciones > 100) {
      return this.fallo('Las raciones deben ser un número entero entre 1 y 100.');
    }

    const tiempo = Number(this.tiempo());
    if (this.tiempo().trim() === '' || !Number.isInteger(tiempo) || tiempo < 0 || tiempo > 10000) {
      return this.fallo('El tiempo debe ser un número entero de minutos entre 0 y 10000.');
    }

    const pasos = this.pasos().map((p) => p.trim()).filter((p) => p !== '');
    if (pasos.length === 0) return this.fallo('Añade al menos un paso de preparación.');

    const filas = this.ingredientes().filter((f) => f.nombre.trim() !== '' || f.cantidad.trim() !== '');
    if (filas.length === 0) return this.fallo('Añade al menos un ingrediente.');

    const ingredientes: NuevaReceta['ingredientes'] = [];
    const vistos = new Set<string>();

    for (const f of filas) {
      const nombre = f.nombre.trim();
      if (nombre === '') return this.fallo('Hay una cantidad sin el nombre de su ingrediente.');

      const clave = nombre.toLowerCase();
      if (vistos.has(clave)) return this.fallo(`El ingrediente «${nombre}» está repetido.`);
      vistos.add(clave);

      const texto = f.cantidad.trim();
      if (texto === '') {
        ingredientes.push({ nombre, cantidad: null, unidad: null }); // al gusto
        continue;
      }

      const cantidad = Number(texto);
      if (!(cantidad > 0) || cantidad > 99999999) {
        return this.fallo(`La cantidad de «${nombre}» debe ser un número mayor que 0.`);
      }
      ingredientes.push({
        nombre,
        cantidad,
        unidad: f.unidad || null,
      });
    }

    return {
      titulo,
      descripcion: this.descripcion().trim(),
      raciones,
      tiempo_preparacion_min: tiempo,
      dificultad: this.dificultad(),
      categorias: this.categoriasElegidas(),
      pasos,
      ingredientes,
    };
  }

  enviar(): void {
    this.error.set('');
    if (
      this.enviando() ||
      (this.idEdicion !== null && !this.edicionCargada())
    ) {
      return;
    }
    const idCreada = this.recetaCreadaId();
    if (idCreada !== null && this.idEdicion === null) {
      this.subirImagenYAbrir(idCreada);
      return;
    }

    const receta = this.preparar();
    if (receta === null) return;

    this.enviando.set(true);
    const peticion = this.idEdicion === null
      ? this.recetasService.crear(receta)
      : this.recetasService.editar(this.idEdicion, receta);

    peticion.subscribe({
      next: (respuesta) => {
        this.recetaCreadaId.set(respuesta.id);
        this.subirImagenYAbrir(respuesta.id);
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        if (err.status === 401) {
          this.error.set('Tu sesión ha caducado. Inicia sesión de nuevo y vuelve a enviar la receta.');
        } else if (err.status === 400 || err.status === 503) {
          this.error.set(err.error?.error ?? 'No se pudo guardar la receta.');
        } else {
          this.error.set('No se pudo guardar la receta. Inténtalo de nuevo.');
        }
      },
    });
  }

  private subirImagenYAbrir(id: number): void {
    const archivo = this.imagen();
    if (archivo === null) {
      this.router.navigate(['/recetas', id]);
      return;
    }

    this.enviando.set(true);
    this.recetasService.subirImagen(id, archivo).subscribe({
      next: () => this.router.navigate(['/recetas', id]),
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.error.set(
          `La receta se ha creado, pero no se pudo subir la imagen: ${err.error?.error ?? 'inténtalo de nuevo.'}`,
        );
      },
    });
  }
}