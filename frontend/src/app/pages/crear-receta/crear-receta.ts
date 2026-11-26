import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { Navbar } from '../../components/navbar/navbar';
import { Categoria } from '../../models/catalogo';
import { NuevaReceta } from '../../models/nueva-receta';
import { UNIDADES } from '../../models/unidades';
import { CategoriasService } from '../../services/categorias.service';
import { RecetasService } from '../../services/recetas.service';

interface FilaIngrediente {
  nombre: string;
  cantidad: string;
  unidad: string;
}

interface FilaPaso {
  clave: number;
  id?: number;
  instruccion: string;
  temporizador_segundos: number | null;
  imagenOriginal: string | null;
  archivo: File | null;
  vistaPrevia: string;
  eliminarImagen: boolean;
  errorImagen: string;
  tiempoMinutos: string;
}

@Component({
  selector: 'app-crear-receta',
  imports: [RouterLink, Navbar],
  templateUrl: './crear-receta.html',
  styleUrl: './crear-receta.scss',
})
export class CrearReceta implements OnInit, OnDestroy {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private recetasService = inject(RecetasService);
  private categoriasService = inject(CategoriasService);

  private siguienteClave = 1;
  private pasosSincronizados = false;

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

  pasos = signal<FilaPaso[]>([this.nuevoPaso()]);

  ingredientes = signal<FilaIngrediente[]>([
    { nombre: '', cantidad: '', unidad: 'g' },
  ]);

  enviando = signal(false);
  error = signal('');

  imagen = signal<File | null>(null);
  vistaPrevia = signal('');
  errorImagen = signal('');

  recetaCreadaId = signal<number | null>(null);
  pendienteImagenes = signal(false);

  opcionesDificultad = [
    { valor: 'facil', texto: 'Fácil' },
    { valor: 'media', texto: 'Media' },
    { valor: 'dificil', texto: 'Difícil' },
  ];

  unidades = UNIDADES;

  ngOnInit(): void {
    const token = localStorage.getItem('token');
    const expira = Number(localStorage.getItem('token_expira'));

    this.haySesion.set(Boolean(token) && Date.now() < expira);

    if (!this.haySesion()) {
      return;
    }

    this.categoriasService.listar().subscribe({
      next: categorias => this.categorias.set(categorias),
      error: () => {
        this.error.set('No se pudieron cargar las categorías.');
      },
    });

    const parametroId = this.route.snapshot.paramMap.get('id');

    if (parametroId === null) {
      return;
    }

    const id = Number(parametroId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      this.error.set('El identificador de la receta no es válido.');
      return;
    }

    this.idEdicion = id;

    this.recetasService.obtener(id).subscribe({
      next: receta => {
        this.titulo.set(receta.titulo);
        this.descripcion.set(receta.descripcion ?? '');
        this.raciones.set(String(receta.raciones));
        this.tiempo.set(String(receta.tiempo_preparacion_min));
        this.dificultad.set(receta.dificultad);

        this.categoriasElegidas.set(
          receta.categorias.map(categoria => categoria.id)
        );

        this.pasos.set(
          receta.pasos.length > 0
            ? receta.pasos.map(paso => ({
                ...this.nuevoPaso(),
                id: paso.id,
                instruccion: paso.instruccion,
                temporizador_segundos:
                  paso.temporizador_segundos ?? null,
                tiempoMinutos:
                  paso.temporizador_segundos == null
                    ? ''
                    : String(paso.temporizador_segundos / 60),
                imagenOriginal: paso.imagen_url
                  ? `${paso.imagen_url}?v=${Date.now()}`
                  : null,
              }))
            : [this.nuevoPaso()]
        );

        this.ingredientes.set(
          receta.ingredientes.length > 0
            ? receta.ingredientes.map(ingrediente => ({
                nombre: ingrediente.nombre,
                cantidad:
                  ingrediente.cantidad === null
                    ? ''
                    : String(ingrediente.cantidad),
                unidad: ingrediente.unidad ?? '',
              }))
            : [{ nombre: '', cantidad: '', unidad: 'g' }]
        );

        this.edicionCargada.set(true);
      },
      error: () => {
        this.error.set('No se pudo cargar la receta para editarla.');
      },
    });
  }

  ngOnDestroy(): void {
    this.liberarVistaPrevia(this.vistaPrevia());

    for (const paso of this.pasos()) {
      this.liberarVistaPrevia(paso.vistaPrevia);
    }
  }

  formularioBloqueado(): boolean {
    return (
      this.enviando() ||
      this.pendienteImagenes() ||
      (this.idEdicion !== null && !this.edicionCargada())
    );
  }

  alternarCategoria(id: number): void {
    this.categoriasElegidas.update(actuales =>
      actuales.includes(id)
        ? actuales.filter(actual => actual !== id)
        : [...actuales, id]
    );
  }

  cambiarPaso(indice: number, instruccion: string): void {
    this.actualizarPaso(indice, { instruccion });
  }

  cambiarTiempoPaso(indice: number, tiempoMinutos: string): void {
    this.actualizarPaso(indice, { tiempoMinutos });
  }

  anadirPaso(): void {
    this.pasos.update(actuales => [...actuales, this.nuevoPaso()]);
  }

  quitarPaso(indice: number): void {
    if (this.pasos().length <= 1) {
      return;
    }

    this.liberarVistaPrevia(this.pasos()[indice].vistaPrevia);

    this.pasos.update(actuales =>
      actuales.filter((_, posicion) => posicion !== indice)
    );
  }

  cambiarIngrediente(
    indice: number,
    campo: keyof FilaIngrediente,
    valor: string
  ): void {
    this.ingredientes.update(actuales =>
      actuales.map((ingrediente, posicion) =>
        posicion === indice
          ? { ...ingrediente, [campo]: valor }
          : ingrediente
      )
    );
  }

  anadirIngrediente(): void {
    this.ingredientes.update(actuales => [
      ...actuales,
      { nombre: '', cantidad: '', unidad: 'g' },
    ]);
  }

  quitarIngrediente(indice: number): void {
    if (this.ingredientes().length <= 1) {
      return;
    }

    this.ingredientes.update(actuales =>
      actuales.filter((_, posicion) => posicion !== indice)
    );
  }

  elegirImagen(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    const archivo = campo.files?.[0];

    campo.value = '';

    if (!archivo) {
      return;
    }

    const error = this.validarImagen(archivo);

    this.errorImagen.set(error);

    if (error) {
      return;
    }

    this.liberarVistaPrevia(this.vistaPrevia());

    this.imagen.set(archivo);
    this.vistaPrevia.set(URL.createObjectURL(archivo));
  }

  quitarImagen(): void {
    this.liberarVistaPrevia(this.vistaPrevia());

    this.imagen.set(null);
    this.vistaPrevia.set('');
    this.errorImagen.set('');
  }

  elegirImagenPaso(indice: number, evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    const archivo = campo.files?.[0];

    campo.value = '';

    if (!archivo) {
      return;
    }

    const error = this.validarImagen(archivo);

    if (error) {
      this.actualizarPaso(indice, { errorImagen: error });
      return;
    }

    this.liberarVistaPrevia(this.pasos()[indice].vistaPrevia);

    this.actualizarPaso(indice, {
      archivo,
      vistaPrevia: URL.createObjectURL(archivo),
      eliminarImagen: false,
      errorImagen: '',
    });
  }

  quitarImagenPaso(indice: number): void {
    const paso = this.pasos()[indice];

    this.liberarVistaPrevia(paso.vistaPrevia);

    this.actualizarPaso(indice, {
      archivo: null,
      vistaPrevia: '',
      eliminarImagen: paso.imagenOriginal !== null,
      errorImagen: '',
    });
  }

  imagenVisiblePaso(paso: FilaPaso): string | null {
    if (paso.vistaPrevia) {
      return paso.vistaPrevia;
    }

    return paso.eliminarImagen ? null : paso.imagenOriginal;
  }

  async enviar(): Promise<void> {
    if (
      this.enviando() ||
      (this.idEdicion !== null && !this.edicionCargada())
    ) {
      return;
    }

    this.error.set('');

    if (this.pendienteImagenes()) {
      this.enviando.set(true);

      try {
        await this.guardarImagenesYAbrir();
      } catch (error) {
        this.mostrarError(error);
      } finally {
        this.enviando.set(false);
      }

      return;
    }

    const datos = this.preparar();

    if (!datos) {
      return;
    }

    this.enviando.set(true);

    try {
      const respuesta = await firstValueFrom(
        this.idEdicion === null
          ? this.recetasService.crear(datos)
          : this.recetasService.editar(this.idEdicion, datos)
      );

      this.recetaCreadaId.set(respuesta.id);
      this.pasosSincronizados = false;

      // Desde aquí los datos ya están guardados.
      // Los reintentos se limitan a las imágenes pendientes.
      this.pendienteImagenes.set(true);

      await this.guardarImagenesYAbrir();
    } catch (error) {
      this.mostrarError(error);
    } finally {
      this.enviando.set(false);
    }
  }

  private nuevoPaso(): FilaPaso {
    return {
      clave: this.siguienteClave++,
      instruccion: '',
      tiempoMinutos: '',
      temporizador_segundos: null,
      imagenOriginal: null,
      archivo: null,
      vistaPrevia: '',
      eliminarImagen: false,
      errorImagen: '',
    };
  }

  private actualizarPaso(
    indice: number,
    cambios: Partial<FilaPaso>
  ): void {
    this.pasos.update(actuales =>
      actuales.map((paso, posicion) =>
        posicion === indice ? { ...paso, ...cambios } : paso
      )
    );
  }

  private validarImagen(archivo: File): string {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type)) {
      return 'Selecciona una imagen JPG, PNG o WebP.';
    }

    if (archivo.size > 5 * 1024 * 1024) {
      return 'La imagen no puede superar los 5 MB.';
    }

    return '';
  }

  private liberarVistaPrevia(url: string): void {
    if (url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }

  private preparar(): NuevaReceta | null {
    const titulo = this.titulo().trim();
    const descripcion = this.descripcion().trim();
    const raciones = Number(this.raciones());
    const tiempo = Number(this.tiempo());

    if (!titulo || titulo.length > 200) {
      this.error.set('Escribe un título de entre 1 y 200 caracteres.');
      return null;
    }

    if (descripcion.length > 500) {
      this.error.set('La descripción no puede superar los 500 caracteres.');
      return null;
    }

    if (
      !this.raciones().trim() ||
      !Number.isInteger(raciones) ||
      raciones < 1 ||
      raciones > 100
    ) {
      this.error.set('Las raciones deben ser un entero entre 1 y 100.');
      return null;
    }

    if (
      !this.tiempo().trim() ||
      !Number.isInteger(tiempo) ||
      tiempo < 0 ||
      tiempo > 10000
    ) {
      this.error.set('El tiempo debe ser un entero entre 0 y 10000 minutos.');
      return null;
    }

    if (!['facil', 'media', 'dificil'].includes(this.dificultad())) {
      this.error.set('Selecciona una dificultad válida.');
      return null;
    }

    if (this.categoriasElegidas().length > 10) {
      this.error.set('Selecciona como máximo 10 categorías.');
      return null;
    }

    if (this.pasos().length < 1 || this.pasos().length > 50) {
      this.error.set('La receta debe tener entre 1 y 50 pasos.');
      return null;
    }

    for (const [indice, paso] of this.pasos().entries()) {
      const instruccion = paso.instruccion.trim();

      if (!instruccion || instruccion.length > 1000) {
        this.error.set(
          `El paso ${indice + 1} debe tener entre 1 y 1000 caracteres.`
        );
        return null;
      }

      const textoTiempo = paso.tiempoMinutos.trim();

      if (textoTiempo !== '') {
        const minutos = Number(textoTiempo);
        const segundos = Math.round(minutos * 60);

        if (
          !Number.isFinite(minutos) ||
          minutos <= 0 ||
          minutos > 1440 ||
          segundos < 1
        ) {
          this.error.set(
            `El tiempo del paso ${indice + 1} debe estar ` +
            'entre 1 segundo y 1440 minutos, o quedar vacío.'
          );
          return null;
        }
      }
    }

    const filas = this.ingredientes().filter(
      ingrediente =>
        ingrediente.nombre.trim() || ingrediente.cantidad.trim()
    );

    if (filas.length === 0) {
      this.error.set('Añade al menos un ingrediente.');
      return null;
    }

    const nombres = new Set<string>();
    const ingredientes: NuevaReceta['ingredientes'] = [];

    for (const fila of filas) {
      const nombre = fila.nombre.trim();

      if (!nombre || nombre.length > 25) {
        this.error.set(
          'Cada ingrediente debe tener un nombre de entre 1 y 25 caracteres.'
        );
        return null;
      }

      const nombreNormalizado = nombre.toLocaleLowerCase('es');

      if (nombres.has(nombreNormalizado)) {
        this.error.set(`El ingrediente «${nombre}» está repetido.`);
        return null;
      }

      nombres.add(nombreNormalizado);

      if (!fila.cantidad.trim()) {
        ingredientes.push({ nombre, cantidad: null, unidad: null });
        continue;
      }

      const cantidad = Number(fila.cantidad);

      if (
        !Number.isFinite(cantidad) ||
        cantidad <= 0 ||
        cantidad > 99999999
      ) {
        this.error.set(`La cantidad de «${nombre}» no es válida.`);
        return null;
      }

      if (!fila.unidad.trim()) {
        this.error.set(`Selecciona una unidad para «${nombre}».`);
        return null;
      }

      ingredientes.push({
        nombre,
        cantidad,
        unidad: fila.unidad.trim(),
      });
    }

    return {
      titulo,
      descripcion,
      raciones,
      tiempo_preparacion_min: tiempo,
      dificultad: this.dificultad(),
      categorias: this.categoriasElegidas(),
      ingredientes,
      pasos: this.pasos().map(paso => ({
        ...(paso.id !== undefined ? { id: paso.id } : {}),
        instruccion: paso.instruccion.trim(),
        temporizador_segundos:
          paso.tiempoMinutos.trim() === ''
            ? null
            : Math.round(Number(paso.tiempoMinutos) * 60),
      })),
    };
  }

  private async guardarImagenesYAbrir(): Promise<void> {
    const recetaId = this.recetaCreadaId();

    if (recetaId === null) {
      throw new Error('No se encontró la receta guardada.');
    }

    const hayCambiosEnPasos = this.pasos().some(
      paso => paso.archivo !== null || paso.eliminarImagen
    );

    if (hayCambiosEnPasos && !this.pasosSincronizados) {
      const receta = await firstValueFrom(
        this.recetasService.obtener(recetaId)
      );

      const guardados = [...receta.pasos].sort(
        (primero, segundo) => primero.numero - segundo.numero
      );

      if (
        guardados.length !== this.pasos().length ||
        guardados.some(
          (paso, indice) =>
            !Number.isSafeInteger(paso.id) ||
            paso.id <= 0 ||
            paso.instruccion.trim() !==
              this.pasos()[indice].instruccion.trim() ||
            (this.pasos()[indice].id !== undefined &&
              this.pasos()[indice].id !== paso.id)
        )
      ) {
        throw new Error(
          'Los pasos guardados no coinciden con el formulario. ' +
          'Abre la receta guardada para revisar los cambios.'
        );
      }

      this.pasos.update(actuales =>
        actuales.map((paso, indice) => ({
          ...paso,
          id: guardados[indice].id,
          imagenOriginal: guardados[indice].imagen_url ?? null,
        }))
      );

      this.pasosSincronizados = true;
    }

    const imagenPrincipal = this.imagen();

    if (imagenPrincipal) {
      await firstValueFrom(
        this.recetasService.subirImagen(recetaId, imagenPrincipal)
      );

      this.imagen.set(null);
    }

    for (let indice = 0; indice < this.pasos().length; indice++) {
      const paso = this.pasos()[indice];

      if (!paso.archivo && !paso.eliminarImagen) {
        continue;
      }

      if (paso.id === undefined) {
        throw new Error(
          `No se pudo identificar el paso ${indice + 1}.`
        );
      }

      if (paso.archivo) {
        const respuesta = await firstValueFrom(
          this.recetasService.subirImagenPaso(
            recetaId,
            paso.id,
            paso.archivo
          )
        );

        this.actualizarPaso(indice, {
          archivo: null,
          imagenOriginal: `${respuesta.paso.imagen_url}?v=${Date.now()}`,
          eliminarImagen: false,
          errorImagen: '',
        });
      } else if (paso.eliminarImagen) {
        await firstValueFrom(
          this.recetasService.quitarImagenPaso(recetaId, paso.id)
        );

        this.actualizarPaso(indice, {
          imagenOriginal: null,
          eliminarImagen: false,
          errorImagen: '',
        });
      }
    }

    const navegacionCorrecta = await this.router.navigate([
      '/recetas',
      recetaId,
    ]);

    if (!navegacionCorrecta) {
      throw new Error(
        'La receta está guardada. Puedes abrirla con «Ver receta guardada».'
      );
    }
  }

  private mostrarError(error: unknown): void {
    let mensaje = 'No se pudo guardar la receta. Inténtalo de nuevo.';

    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) {
        mensaje = 'La sesión ha caducado. Vuelve a iniciar sesión.';
      } else if (typeof error.error?.error === 'string') {
        mensaje = error.error.error;
      } else if (error.status === 0) {
        mensaje = 'No se pudo conectar con el servidor.';
      }
    } else if (error instanceof Error) {
      mensaje = error.message;
    }

    this.error.set(
      this.pendienteImagenes()
        ? 'Los datos de la receta están guardados. ' +
          'No se ha podido completar el guardado de las imágenes. ' +
          mensaje +
          ' Puedes reintentar las operaciones pendientes.'
        : mensaje
    );
  }
}