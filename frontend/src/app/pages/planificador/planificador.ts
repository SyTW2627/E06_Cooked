import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { Navbar } from '../../components/navbar/navbar';
import { SelectorReceta } from '../../components/selector-receta/selector-receta';
import { RecetaResumen } from '../../models/catalogo';
import { Franja, Menu, PlatoMenu, Propuesta, RecetaPlato, ItemLista } from '../../models/planificador';
import { PlanificadorService } from '../../services/planificador.service';

@Component({
  selector: 'app-planificador',
  imports: [Navbar, SelectorReceta],
  templateUrl: './planificador.html',
  styleUrl: './planificador.scss',
})
export class Planificador implements OnInit {
  private planificadorService = inject(PlanificadorService);

  // Estado de la semana que se está editando
  fechaInicio = signal('');
  numPersonas = signal(1);
  platos = signal<PlatoMenu[]>([]);

  // Estado de la pantalla
  hayCambios = signal(false);
  cargando = signal(true);
  guardando = signal(false);
  error = signal('');
  errorGuardado = signal('');
  mensaje = signal('');

  // Hueco para el que está abierto el selector de recetas (null = cerrado)
  hueco = signal<{ dia: number; franja: Franja } | null>(null);

  // Hueco cuyo menú «⋯» está desplegado (null = ninguno)
  menuAbierto = signal<string | null>(null);

  // Propuestas
  priorizarDespensa = signal(false);
  sugiriendo = signal(false);
  propuestas = signal<Propuesta[]>([]);
  cargandoPropuestas = signal(false);
  private peticionPropuestas = 0;

  // Lista de la compra
  lista = signal<ItemLista[]>([]);
  usarDespensa = signal(true);
  generandoLista = signal(false);
  listaGenerada = signal(false);
  listaDesactualizada = signal(false);
  errorLista = signal('');
  verTodo = signal(false);
  private peticionLista = 0;
  editandoId = signal<number | null>(null);

  // El índice + 1 coincide con el número de día que guardamos (1 = lunes)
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

  // Huecos vacíos de la semana, ordenados por día y, dentro del día, comida antes que cena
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

  // La vista previa enseña los primeros ingredientes; «Ver lista completa» los muestra todos
  itemsVisibles = computed(() =>
    this.verTodo() ? this.lista() : this.lista().slice(0, 6)
  );

  ngOnInit(): void {
    this.fechaInicio.set(this.lunesDe(new Date()));
    this.cargarMenu();
  }

  // ---------- Carga y guardado ----------

  cargarMenu(): void {
    const fecha = this.fechaInicio();

    this.cargando.set(true);
    this.error.set('');
    this.errorGuardado.set('');
    this.mensaje.set('');

    this.planificadorService.obtenerMenu(fecha).subscribe({
      next: (menu) => {
        // Si el usuario ya cambió de semana, ignoramos esta respuesta tardía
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

    // `despues` se ejecuta solo si el guardado ha ido bien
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
  }

  // ---------- Navegación entre semanas ----------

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

  // ---------- Edición de la semana ----------

  cambiarPersonas(cambio: number): void {
    const nuevas = this.numPersonas() + cambio;
    if (nuevas < 1 || nuevas > 20) return;

    this.numPersonas.set(nuevas);
    this.marcarCambio();

    // Con la despensa activada las cantidades dependen de las personas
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

  // Coloca una receta en un hueco; si ya había un plato, lo sustituye
  private ponerPlato(dia: number, franja: Franja, receta: RecetaPlato | RecetaResumen): void {
    const nuevo: PlatoMenu = {
      dia,
      franja,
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
  }

  // Devuelve el plato de un hueco concreto, o undefined si está vacío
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

  // Un clic en cualquier otro sitio cierra el menú
  @HostListener('document:click')
  cerrarMenu(): void {
    this.menuAbierto.set(null);
  }

  // ---------- Propuestas ----------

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

  // «Sugerir menú»: rellena solo los huecos vacíos, sin tocar lo ya elegido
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

        // Los huecos pudieron cambiar mientras llegaba la respuesta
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

  // «Completa los huecos de tu semana»: tres propuestas para los huecos libres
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
        // Solo vale la respuesta de la última petición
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

  // El «+» de una propuesta la coloca en el primer hueco libre
  anadirPropuesta(propuesta: Propuesta): void {
    const libre = this.huecosLibres()[0];
    if (!libre) return;

    this.ponerPlato(libre.dia, libre.franja, propuesta);
    this.marcarCambio();
    this.refrescarPropuestas();
  }
  
  // ---------- Lista de la compra ----------

  // Lee la lista ya guardada de la semana
  cargarLista(): void {
    const fecha = this.fechaInicio();
    const peticion = ++this.peticionLista;

    this.planificadorService.obtenerLista(fecha).subscribe({
      next: (lista) => {
        if (peticion !== this.peticionLista || fecha !== this.fechaInicio()) return;

        this.lista.set(lista.items);
        if (lista.items.length > 0) this.listaGenerada.set(true);
      },
      error: () => {
        if (peticion !== this.peticionLista || fecha !== this.fechaInicio()) return;
        this.lista.set([]);
      },
    });
  }

  // «Generar lista de la compra»: la lista sale del menú guardado,
  // así que si hay cambios sin guardar se guardan antes
  generarLista(): void {
    if (this.totalPlatos() === 0 || this.generandoLista()) return;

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

  // «200 g», «2 lomos»... y «Al gusto» cuando la receta no indica cantidad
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
        this.lista.set(lista.items); // el servidor manda los comprados al final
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
    if (item.cantidad !== null) this.editandoId.set(item.id);
  }

  guardarCantidad(item: ItemLista, texto: string): void {
    // Enter y la pérdida de foco pueden llegar seguidos: solo vale la primera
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

  // Descarga la lista de la semana como archivo de texto
  descargarLista(): void {
    const items = this.lista();
    if (items.length === 0) return;

    const lineas = items.map((item) => {
      const marca = item.comprado ? '[x]' : '[ ]';
      return `${marca} ${item.nombre} - ${this.textoCantidad(item)}`;
    });

    const texto = [
      `Lista de la compra - semana del ${this.rangoSemana()}`,
      '',
      ...lineas,
    ].join('\n');

    const blob = new Blob([texto], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `lista-compra-${this.fechaInicio()}.txt`;
    enlace.click();

    URL.revokeObjectURL(url);
  }

  // ---------- Fechas (siempre en hora local, formato 'AAAA-MM-DD') ----------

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
    const diasDesdeLunes = (d.getDay() + 6) % 7; // getDay(): 0 = domingo
    d.setDate(d.getDate() - diasDesdeLunes);
    return this.aTexto(d);
  }
}