import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { Navbar } from '../../components/navbar/navbar';
import { SelectorReceta } from '../../components/selector-receta/selector-receta';
import { RecetaResumen } from '../../models/catalogo';
import { Franja, Menu, PlatoMenu } from '../../models/planificador';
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

  guardar(): void {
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
          if (fecha === this.fechaInicio()) {
            this.aplicarMenu(menu);
            this.mensaje.set('Menú guardado');
          }
          this.guardando.set(false);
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

    const nuevo: PlatoMenu = {
      dia: destino.dia,
      franja: destino.franja,
      receta: {
        id: receta.id,
        titulo: receta.titulo,
        imagen_url: receta.imagen_url,
        tiempo_preparacion_min: receta.tiempo_preparacion_min,
      },
    };

    // Si el hueco ya tenía un plato, se sustituye
    this.platos.update((lista) => [
      ...lista.filter((p) => !(p.dia === destino.dia && p.franja === destino.franja)),
      nuevo,
    ]);

    this.marcarCambio();
    this.cerrarSelector();
  }

  quitarPlato(dia: number, franja: Franja): void {
    this.platos.update((lista) =>
      lista.filter((p) => !(p.dia === dia && p.franja === franja))
    );
    this.marcarCambio();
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