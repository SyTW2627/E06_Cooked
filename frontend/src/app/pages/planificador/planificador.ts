import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { Navbar } from '../../components/navbar/navbar';
import { SelectorReceta } from '../../components/selector-receta/selector-receta';
import { RecetaResumen } from '../../models/catalogo';
import { Franja, Menu, PlatoMenu, Propuesta, RecetaPlato, ItemLista, ResultadoCompletar } from '../../models/planificador';
import { PlanificadorService } from '../../services/planificador.service';

@Component({
  selector: 'app-planificador',
  imports: [Navbar, SelectorReceta],
  templateUrl: './planificador.html',
  styleUrl: './planificador.scss',
})
export class Planificador implements OnInit {
  private planificadorService = inject(PlanificadorService);

  fechaInicio = signal('');
  numPersonas = signal(1);
  platos = signal<PlatoMenu[]>([]);
  completando = signal(false);

  platosPendientes = computed(() => this.platos().filter((p) => !p.completado).length);

  hayCambios = signal(false);
  cargando = signal(true);
  guardando = signal(false);
  error = signal('');
  errorGuardado = signal('');
  mensaje = signal('');

  hueco = signal<{ dia: number; franja: Franja } | null>(null);

  menuAbierto = signal<string | null>(null);

  priorizarDespensa = signal(false);
  sugiriendo = signal(false);
  propuestas = signal<Propuesta[]>([]);
  cargandoPropuestas = signal(false);
  private peticionPropuestas = 0;

  lista = signal<ItemLista[]>([]);
  usarDespensa = signal(true);
  generandoLista = signal(false);
  listaGenerada = signal(false);
  listaDesactualizada = signal(false);
  errorLista = signal('');
  verTodo = signal(false);
  private peticionLista = 0;
  editandoId = signal<number | null>(null);

  dias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  franjas: Franja[] = ['comida', 'cena'];

  totalPlatos = computed(() => this.platos().length);

  esSemanaActual = computed(() => this.fechaInicio() === this.lunesDe(new Date()));

  rangoSemana = computed(() => {
    if (!this.fechaInicio()) return '';

    const inicio = this.aFecha(this.fechaInicio());
    const fin = new Date(inicio);
    fin.setDate(fin.getDate() + 6);

    const formato = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
    return `${formato.format(inicio)} – ${formato.format(fin)}`;
  });

  huecosLibres = computed(() => {
    const ocupados = new Set(this.platos().map((p) => `${p.dia}-${p.franja}`));
    const libres: { dia: number; franja: Franja }[] = [];

    for (let dia = 1; dia <= 7; dia++) {
      for (const franja of this.franjas) {
        if (!ocupados.has(`${dia}-${franja}`)) libres.push({ dia, franja });
      }
    }

    return libres;
  });

  itemsVisibles = computed(() =>
    this.verTodo() ? this.lista() : this.lista().slice(0, 6)
  );

  ngOnInit(): void {
    this.fechaInicio.set(this.lunesDe(new Date()));
    this.cargarMenu();
  }

  cargarMenu(): void {
    const fecha = this.fechaInicio();

    this.cargando.set(true);
    this.error.set('');
    this.errorGuardado.set('');
    this.mensaje.set('');

    this.planificadorService.obtenerMenu(fecha).subscribe({
      next: (menu) => {
        if (fecha !== this.fechaInicio()) return;
        this.aplicarMenu(menu);
        this.cargando.set(false);
      },
      error: () => {
        if (fecha !== this.fechaInicio()) return;
        this.error.set('No se pudo cargar el planificador');
        this.cargando.set(false);
      },
    });
  }

  guardar(despues?: () => void): void {
    const fecha = this.fechaInicio();

    this.guardando.set(true);
    this.errorGuardado.set('');
    this.mensaje.set('');

    this.planificadorService
      .guardarMenu(fecha, {
        num_personas: this.numPersonas(),
        platos: this.platos().map((p) => ({
          dia: p.dia,
          franja: p.franja,
          receta_id: p.receta.id,
        })),
      })
      .subscribe({
        next: (menu) => {
          this.guardando.set(false);
          if (fecha !== this.fechaInicio()) return;

          this.aplicarMenu(menu);
          this.mensaje.set('Menú guardado');
          despues?.();
        },
        error: () => {
          this.errorGuardado.set('No se pudo guardar el menú');
          this.guardando.set(false);
        },
      });
  }

  private aplicarMenu(menu: Menu): void {
    this.numPersonas.set(menu.num_personas);
    this.platos.set(menu.platos);
    this.hayCambios.set(false);
    this.refrescarPropuestas();
    this.cargarLista();
  }

  cambiarSemana(dias: number): void {
    if (!this.confirmarDescarte()) return;

    this.fechaInicio.set(this.sumarDias(this.fechaInicio(), dias));
    this.cargarMenu();
  }

  irAEstaSemana(): void {
    if (this.esSemanaActual() || !this.confirmarDescarte()) return;

    this.fechaInicio.set(this.lunesDe(new Date()));
    this.cargarMenu();
  }

  private confirmarDescarte(): boolean {
    return (
      !this.hayCambios() ||
      window.confirm('Tienes cambios sin guardar. ¿Quieres descartarlos?')
    );
  }

  cambiarPersonas(cambio: number): void {
    const nuevas = this.numPersonas() + cambio;
    if (nuevas < 1 || nuevas > 20) return;

    this.numPersonas.set(nuevas);
    this.marcarCambio();

    if (this.priorizarDespensa()) this.refrescarPropuestas();
  }

  abrirSelector(dia: number, franja: Franja): void {
    this.hueco.set({ dia, franja });
  }

  cerrarSelector(): void {
    this.hueco.set(null);
  }

  colocarReceta(receta: RecetaResumen): void {
    const destino = this.hueco();
    if (!destino) return;

    this.ponerPlato(destino.dia, destino.franja, receta);
    this.marcarCambio();
    this.cerrarSelector();
    this.refrescarPropuestas();
  }

  quitarPlato(dia: number, franja: Franja): void {
    this.platos.update((lista) =>
      lista.filter((p) => !(p.dia === dia && p.franja === franja))
    );
    this.marcarCambio();
    this.refrescarPropuestas();
  }
  
  quitarTodos(): void {
    const total = this.totalPlatos();
    if (total === 0) return;

    const confirmado = window.confirm(
      total === 1
        ? 'Se quitará la receta de esta semana. Los cambios se guardan al pulsar «Guardar menú». ¿Continuar?'
        : `Se quitarán las ${total} recetas de esta semana. Los cambios se guardan al pulsar «Guardar menú». ¿Continuar?`
    );
    if (!confirmado) return;

    this.menuAbierto.set(null);
    this.platos.set([]);
    this.marcarCambio();
    this.refrescarPropuestas();
  }

  completarPlato(dia: number, franja: Franja): void {
    this.menuAbierto.set(null);
    this.ejecutarCompletar(
      (fecha) => this.planificadorService.completarPlato(fecha, dia, franja),
      'Receta completada.'
    );
  }

  completarSemana(): void {
    const pendientes = this.platosPendientes();
    if (pendientes === 0 || this.completando()) return;

    const confirmado = window.confirm(
      `Se marcarán ${pendientes} ${pendientes === 1 ? 'receta' : 'recetas'} como completadas ` +
        'y se descontarán sus ingredientes de tu despensa. Esta acción no se puede deshacer. ¿Continuar?'
    );
    if (!confirmado) return;

    this.ejecutarCompletar(
      (fecha) => this.planificadorService.completarSemana(fecha),
      'Semana completada.'
    );
  }

  private ejecutarCompletar(
    peticion: (fecha: string) => Observable<ResultadoCompletar>,
    textoOk: string
  ): void {
    if (this.completando()) return;

    const lanzar = () => {
      const fecha = this.fechaInicio();

      this.completando.set(true);
      this.errorGuardado.set('');

      peticion(fecha).subscribe({
        next: (resultado) => {
          this.completando.set(false);
          if (fecha !== this.fechaInicio()) return;

          this.aplicarMenu(resultado.menu); 
          this.listaDesactualizada.set(true);
          this.mensaje.set(`${textoOk} ${this.textoDespensa(resultado.despensa)}`);
        },
        error: (err) => {
          this.completando.set(false);
          this.errorGuardado.set(
            err.status === 404
              ? 'Guarda el menú antes de completarlo.'
              : 'No se pudo completar. Inténtalo de nuevo.'
          );
        },
      });
    };

    if (this.hayCambios()) {
      this.guardar(lanzar);
    } else {
      lanzar();
    }
  }

  private textoDespensa(despensa: { actualizados: number; agotados: number }): string {
    if (despensa.actualizados === 0 && despensa.agotados === 0) {
      return 'No ha cambiado nada en tu despensa.';
    }

    const partes: string[] = [];
    if (despensa.actualizados > 0) {
      partes.push(
        `${despensa.actualizados} ${despensa.actualizados === 1 ? 'ingrediente actualizado' : 'ingredientes actualizados'}`
      );
    }
    if (despensa.agotados > 0) {
      partes.push(`${despensa.agotados} ${despensa.agotados === 1 ? 'agotado' : 'agotados'}`);
    }

    return `Despensa: ${partes.join(', ')}.`;
  }

  private ponerPlato(dia: number, franja: Franja, receta: RecetaPlato | RecetaResumen): void {
    const nuevo: PlatoMenu = {
      dia,
      franja,
      completado:false,
      receta: {
        id: receta.id,
        titulo: receta.titulo,
        imagen_url: receta.imagen_url,
        tiempo_preparacion_min: receta.tiempo_preparacion_min,
      },
    };

    this.platos.update((lista) => [
      ...lista.filter((p) => !(p.dia === dia && p.franja === franja)),
      nuevo,
    ]);
  }

  private marcarCambio(): void {
    this.hayCambios.set(true);
    this.mensaje.set('');
    this.errorGuardado.set('');
    this.listaDesactualizada.set(true);
  }

  platoEn(dia: number, franja: Franja): PlatoMenu | undefined {
    return this.platos().find((p) => p.dia === dia && p.franja === franja);
  }

  alternarMenu(dia: number, franja: Franja): void {
    const clave = `${dia}-${franja}`;
    this.menuAbierto.update((actual) => (actual === clave ? null : clave));
  }

  esMenuAbierto(dia: number, franja: Franja): boolean {
    return this.menuAbierto() === `${dia}-${franja}`;
  }

  @HostListener('document:click')
  cerrarMenu(): void {
    this.menuAbierto.set(null);
  }

  cambiarDespensa(): void {
    this.priorizarDespensa.update((activo) => !activo);
    this.refrescarPropuestas();
  }

  private pedirPropuestas(limite: number) {
    return this.planificadorService.obtenerPropuestas({
      limite,
      personas: this.numPersonas(),
      excluir: [...new Set(this.platos().map((p) => p.receta.id))],
      priorizarDespensa: this.priorizarDespensa(),
    });
  }

  sugerirMenu(): void {
    if (this.huecosLibres().length === 0) {
      this.mensaje.set('No quedan huecos libres en esta semana.');
      return;
    }

    const fecha = this.fechaInicio();

    this.sugiriendo.set(true);
    this.mensaje.set('');
    this.errorGuardado.set('');

    this.pedirPropuestas(this.huecosLibres().length).subscribe({
      next: (lista) => {
        this.sugiriendo.set(false);
        if (fecha !== this.fechaInicio()) return;

        const libres = this.huecosLibres();
        const cantidad = Math.min(libres.length, lista.length);

        if (cantidad === 0) {
          this.mensaje.set(
            this.priorizarDespensa()
              ? 'Ninguna receta aprovecha tu despensa por ahora.'
              : 'No hay propuestas disponibles por ahora.'
          );
          return;
        }

        for (let i = 0; i < cantidad; i++) {
          this.ponerPlato(libres[i].dia, libres[i].franja, lista[i]);
        }

        this.marcarCambio();
        this.mensaje.set(
          cantidad < libres.length
            ? `Solo se han encontrado ${cantidad} propuestas. Revisa el menú y guarda los cambios.`
            : 'Menú sugerido. Revísalo y guarda los cambios.'
        );
        this.refrescarPropuestas();
      },
      error: () => {
        this.sugiriendo.set(false);
        this.errorGuardado.set('No se pudieron obtener propuestas');
      },
    });
  }

  refrescarPropuestas(): void {
    const peticion = ++this.peticionPropuestas;

    if (this.huecosLibres().length === 0) {
      this.propuestas.set([]);
      this.cargandoPropuestas.set(false);
      return;
    }

    this.cargandoPropuestas.set(true);

    this.pedirPropuestas(3).subscribe({
      next: (lista) => {
        if (peticion !== this.peticionPropuestas) return;
        this.propuestas.set(lista);
        this.cargandoPropuestas.set(false);
      },
      error: () => {
        if (peticion !== this.peticionPropuestas) return;
        this.propuestas.set([]);
        this.cargandoPropuestas.set(false);
      },
    });
  }

  anadirPropuesta(propuesta: Propuesta): void {
    const libre = this.huecosLibres()[0];
    if (!libre) return;

    this.ponerPlato(libre.dia, libre.franja, propuesta);
    this.marcarCambio();
    this.refrescarPropuestas();
  }
  
  cargarLista(): void {
    const fecha = this.fechaInicio();
    const peticion = ++this.peticionLista;

    this.planificadorService.obtenerLista(fecha).subscribe({
      next: (lista) => {
        if (peticion !== this.peticionLista || fecha !== this.fechaInicio()) return;

        this.lista.set(lista.items);

        if (lista.items.length > 0) {
          this.listaGenerada.set(true);
        } else if (this.platos().length === 0) {
          this.listaGenerada.set(false);
        }
      },
      error: () => {
        if (peticion !== this.peticionLista || fecha !== this.fechaInicio()) return;
        this.lista.set([]);
        this.errorLista.set('No se pudo cargar tu lista de la compra.');
      },
    });
  }

  generarLista(): void {
    if (this.platosPendientes() === 0 || this.generandoLista()) return;

    if (
      this.lista().some((item) => item.comprado) &&
      !window.confirm('Al generar la lista de nuevo se perderán las marcas de «comprado». ¿Continuar?')
    ) {
      return;
    }
    
    if (this.hayCambios()) {
      this.guardar(() => this.pedirLista());
      return;
    }

    this.pedirLista();
  }

  private pedirLista(): void {
    const fecha = this.fechaInicio();
    const peticion = ++this.peticionLista;

    this.generandoLista.set(true);
    this.errorLista.set('');

    this.planificadorService.generarLista(fecha, this.usarDespensa()).subscribe({
      next: (lista) => {
        this.generandoLista.set(false);
        if (peticion !== this.peticionLista || fecha !== this.fechaInicio()) return;

        this.lista.set(lista.items);
        this.listaGenerada.set(true);
        this.listaDesactualizada.set(false);
        this.verTodo.set(false);
      },
      error: () => {
        this.generandoLista.set(false);
        this.errorLista.set('No se pudo generar la lista de la compra');
      },
    });
  }

  textoCantidad(item: ItemLista): string {
    if (item.cantidad === null) return 'Al gusto';

    const numero = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(
      item.cantidad
    );
    return item.unidad ? `${numero} ${item.unidad}` : numero;
  }

  // Marca o desmarca como comprado. Se actualiza al instante y se revierte si falla
  alternarComprado(item: ItemLista): void {
    const fecha = this.fechaInicio();
    const nuevo = !item.comprado;

    this.errorLista.set('');
    this.cambiarItemLocal(item.id, { comprado: nuevo });

    this.planificadorService.actualizarItem(fecha, item.id, { comprado: nuevo }).subscribe({
      next: (lista) => {
        if (fecha !== this.fechaInicio()) return;
        this.lista.set(lista.items); 
      },
      error: () => {
        if (fecha !== this.fechaInicio()) return;
        this.cambiarItemLocal(item.id, { comprado: !nuevo });
        this.errorLista.set('No se pudo actualizar el producto');
      },
    });
  }

  private cambiarItemLocal(id: number, cambios: Partial<ItemLista>): void {
    this.lista.update((items) =>
      items.map((item) => (item.id === id ? { ...item, ...cambios } : item))
    );
  }

  editarCantidad(item: ItemLista): void {
    if (item.cantidad === null) return;

    this.editandoId.set(item.id);

    setTimeout(() => {
      const campo = document.getElementById(`cantidad-${item.id}`) as HTMLInputElement | null;
      campo?.focus();
      campo?.select();
    });
  }

  guardarCantidad(item: ItemLista, texto: string): void {
    if (this.editandoId() !== item.id) return;
    this.editandoId.set(null);

    const cantidad = Number(texto.replace(',', '.'));
    if (!Number.isFinite(cantidad) || cantidad <= 0 || cantidad > 99999999) return;
    if (cantidad === item.cantidad) return;

    const fecha = this.fechaInicio();
    this.errorLista.set('');

    this.planificadorService.actualizarItem(fecha, item.id, { cantidad }).subscribe({
      next: (lista) => {
        if (fecha !== this.fechaInicio()) return;
        this.lista.set(lista.items);
      },
      error: () => this.errorLista.set('No se pudo cambiar la cantidad'),
    });
  }

  quitarItem(item: ItemLista): void {
    const fecha = this.fechaInicio();
    this.errorLista.set('');

    this.planificadorService.quitarItem(fecha, item.id).subscribe({
      next: (lista) => {
        if (fecha !== this.fechaInicio()) return;
        this.lista.set(lista.items);
      },
      error: () => this.errorLista.set('No se pudo quitar el producto'),
    });
  }

  fechaHoy(): string {
    return new Date().toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  imprimirLista(): void {
    if (this.lista().length === 0) return;

    const tituloOriginal = document.title;
    document.title = `lista-compra-${this.fechaInicio()}`;

    window.addEventListener(
      'afterprint',
      () => {
        document.title = tituloOriginal;
      },
      { once: true }
    );

    window.print();
  }

  private aFecha(texto: string): Date {
    const [anio, mes, dia] = texto.split('-').map(Number);
    return new Date(anio, mes - 1, dia);
  }

  private aTexto(fecha: Date): string {
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${fecha.getFullYear()}-${mes}-${dia}`;
  }

  private sumarDias(texto: string, dias: number): string {
    const fecha = this.aFecha(texto);
    fecha.setDate(fecha.getDate() + dias);
    return this.aTexto(fecha);
  }

  private lunesDe(fecha: Date): string {
    const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
    const diasDesdeLunes = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - diasDesdeLunes);
    return this.aTexto(d);
  }
}