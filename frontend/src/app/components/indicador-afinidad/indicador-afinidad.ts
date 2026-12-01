import { Component, Input, OnChanges, OnDestroy, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { Afinidad, DesgloseAfinidad, MetodoAfinidad } from '../../models/afinidad';
import { AfinidadService } from '../../services/afinidad.service';
import { AuthService } from '../../services/auth.service';


export const TEXTO_ARIA_AFINIDAD = 'Calculada con tus reseñas y preferencias.';

export const UMBRAL_MOTIVO_AFINIDAD = 50;

const METODOS: { clave: keyof DesgloseAfinidad; nombre: string; sinDatos: string }[] = [
  { clave: 'contenido', nombre: 'Parecido a recetas que te gustaron', sinDatos: 'Aún no has valorado recetas con 4 o 5 ★' },
  { clave: 'popularidad', nombre: 'Popularidad y tus categorías favoritas', sinDatos: 'Todavía no hay datos' },
  { clave: 'colaborativo', nombre: 'Usuarios con gustos parecidos', sinDatos: 'Aún no hay usuarios con gustos parecidos a los tuyos' },
];

type FilaDesglose = { nombre: string; sinDatos: string; metodo: MetodoAfinidad };

type Vista =
  | { tipo: 'porcentaje'; valor: number; motivo: string; filas: FilaDesglose[] }
  | { tipo: 'texto'; texto: string };

let siguienteId = 0;


@Component({
  selector: 'app-indicador-afinidad',
  templateUrl: './indicador-afinidad.html',
  styleUrl: './indicador-afinidad.scss',
})
export class IndicadorAfinidad implements OnChanges, OnDestroy {
  private afinidadService = inject(AfinidadService);
  private auth = inject(AuthService);

  @Input({ required: true }) receta!: { id: number };
  @Input() formato: 'anillo' | 'chip' = 'anillo';

  readonly afinidad = signal<Afinidad | null>(null);
  readonly abierto = signal(false);
  readonly textoAria = TEXTO_ARIA_AFINIDAD;
  readonly idDesglose = `desglose-afinidad-${++siguienteId}`;
  private peticion?: Subscription;

  ngOnChanges(): void {
    this.peticion?.unsubscribe();
    this.afinidad.set(null);
    if (!this.receta || !this.auth.sesionActiva()) return;

    this.peticion = this.afinidadService.obtener(this.receta.id).subscribe({
      next: (afinidad) => this.afinidad.set(afinidad),
      error: () => this.afinidad.set(null),
    });
  }

  ngOnDestroy(): void {
    this.peticion?.unsubscribe();
  }

  alternarDesglose(): void {
    this.abierto.update((abierto) => !abierto);
  }

  get vista(): Vista | null {
    const a = this.afinidad();
    if (!a || a.estado === 'propia') return null;

    if (a.estado === 'calculada' && a.personalizada) {
      const personal = !/^(Popular en Cooked|Receta nueva)/.test(a.motivo);
      const motivo = personal && a.afinidad >= UMBRAL_MOTIVO_AFINIDAD ? a.motivo : '';
      const filas = METODOS.map((m) => ({ nombre: m.nombre, sinDatos: m.sinDatos, metodo: a.desglose[m.clave] }));
      return { tipo: 'porcentaje', valor: a.afinidad, motivo, filas };
    }

    if (this.formato === 'chip') return null;

    if (a.estado === 'resenada') return { tipo: 'texto', texto: `La valoraste con ${a.puntuacion} ★` };
    if (a.estado === 'excluida') return { tipo: 'texto', texto: 'Lleva un ingrediente que has excluido' };
    return { tipo: 'texto', texto: 'Valora algunas recetas para ver tu afinidad' };
  }

  porcentajePeso(peso: number): number {
    return Math.round(peso * 100);
  }

  fondoAnillo(valor: number): string {
    return `conic-gradient(#8FA35A ${valor}%, #E5DCD8 0)`;
  }
}
