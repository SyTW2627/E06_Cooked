import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnDestroy,
  inject,
  signal,
} from '@angular/core';

import { Subscription } from 'rxjs';

import {
  EstadisticasReverse,
  PeriodoEstadisticas,
  ClaveNutriente,
} from '../../models/reverse-estadisticas';

import {
  ObjetivosNutricionales,
} from '../../models/reverse';

import {
  ReverseEstadisticasService,
} from '../../services/reverse-estadisticas.service';

import {
  NutritionRadar,
} from '../nutrition-radar/nutrition-radar';

import {
  NutritionEvolution,
} from '../nutrition-evolution/nutrition-evolution';

@Component({
  selector: 'app-nutrition-dashboard',
  standalone: true,
  imports: [
    NutritionRadar,
    NutritionEvolution,
  ],
  templateUrl: './nutrition-dashboard.html',
  styleUrl: './nutrition-dashboard.scss',
})
export class NutritionDashboard implements OnInit, OnDestroy {

  @Input() objetivos: ObjetivosNutricionales = {};

  @Output() estadisticasActualizadas =
    new EventEmitter<EstadisticasReverse | null>();

  private readonly servicio =
    inject(ReverseEstadisticasService);

  private peticion?: Subscription;

  readonly periodo = signal<PeriodoEstadisticas>('7');

  readonly estadisticas =
    signal<EstadisticasReverse | null>(null);

  readonly cargando = signal(false);

  readonly error = signal('');

  readonly nutrientes: {
    clave: ClaveNutriente;
    nombre: string;
    unidad: string;
  }[] = [
    {
      clave: 'kcal_racion',
      nombre: 'Calorías',
      unidad: 'kcal',
    },
    {
      clave: 'proteinas_racion',
      nombre: 'Proteínas',
      unidad: 'g',
    },
    {
      clave: 'hidratos_racion',
      nombre: 'Hidratos',
      unidad: 'g',
    },
    {
      clave: 'grasas_racion',
      nombre: 'Grasas',
      unidad: 'g',
    },
    {
      clave: 'azucares_racion',
      nombre: 'Azúcares',
      unidad: 'g',
    },
  ];

  ngOnInit(): void {
    this.cargarEstadisticas();
  }

  ngOnDestroy(): void {
    this.peticion?.unsubscribe();
  }

  cambiarPeriodo(periodo: PeriodoEstadisticas): void {
    if (this.periodo() === periodo) {
      return;
    }

    this.periodo.set(periodo);

    this.cargarEstadisticas();
  }

  cargarEstadisticas(): void {
    this.peticion?.unsubscribe();

    this.cargando.set(true);
    this.error.set('');
    this.estadisticas.set(null);

    this.estadisticasActualizadas.emit(null);

    this.peticion = this.servicio
      .obtenerEstadisticas(this.periodo())
      .subscribe({
        next: estadisticas => {
          this.estadisticas.set(estadisticas);
          this.cargando.set(false);

          this.estadisticasActualizadas.emit(
            estadisticas
          );
        },

        error: () => {
          this.error.set(
            'No se han podido cargar las estadísticas nutricionales.'
          );

          this.cargando.set(false);
        },
      });
  }

  obtenerDiferencia(
    clave: ClaveNutriente
  ): number | null {
    const media = this.estadisticas()?.medias[clave];
    const objetivo = this.objetivos[clave];

    if (media == null || objetivo == null) {
      return null;
    }

    return Math.round((media - objetivo) * 100) / 100;
  }

  obtenerResumen(): {
    clave: ClaveNutriente;
    nombre: string;
    unidad: string;
    diferencia: number;
  }[] {
    return this.nutrientes.flatMap(nutriente => {
      const diferencia = this.obtenerDiferencia(
        nutriente.clave
      );

      if (diferencia === null) {
        return [];
      }

      return [
        {
          ...nutriente,
          diferencia,
        },
      ];
    });
  }

  formatearDiferencia(valor: number): string {
    const texto = Math.abs(valor).toLocaleString(
      'es-ES',
      {
        maximumFractionDigits: 2,
      }
    );

    if (valor > 0) {
      return `+${texto}`;
    }

    if (valor < 0) {
      return `-${texto}`;
    }

    return '0';
  }
}