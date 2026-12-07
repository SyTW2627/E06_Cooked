import { Component, OnDestroy, inject, signal, computed } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';

import { Navbar } from '../../components/navbar/navbar';
import { ReverseService } from '../../services/reverse.service';
import { CompatibilidadInfo } from '../../components/compatibilidad-info/compatibilidad-info';
import { NutritionDashboard } from '../../components/nutrition-dashboard/nutrition-dashboard';
import { EstadisticasReverse } from '../../models/reverse-estadisticas';

import {
  ObjetivosNutricionales,
  FiltrosReverse,
  RecomendacionReverse,
} from '../../models/reverse';

type ClaveNutriente = keyof ObjetivosNutricionales;

interface ConfiguracionNutriente {
  clave: ClaveNutriente;
  nombre: string;
  unidad: string;
  min: number;
  max: number;
  paso: number;
  valorInicial: number;
}

@Component({
  selector: 'app-reverse',
  imports: [Navbar, CompatibilidadInfo, NutritionDashboard,],
  templateUrl: './reverse.html',
  styleUrl: './reverse.scss',
})

export class Reverse implements OnDestroy {
  private router = inject(Router);
  private reverseService = inject(ReverseService);
  private peticion?: Subscription;

  readonly nutrientes: ConfiguracionNutriente[] = [
    {
      clave: 'kcal_racion',
      nombre: 'Calorías',
      unidad: 'kcal',
      min: 0,
      max: 2000,
      paso: 10,
      valorInicial: 500,
    },
    {
      clave: 'proteinas_racion',
      nombre: 'Proteínas',
      unidad: 'g',
      min: 0,
      max: 100,
      paso: 1,
      valorInicial: 40,
    },
    {
      clave: 'hidratos_racion',
      nombre: 'Hidratos de carbono',
      unidad: 'g',
      min: 0,
      max: 200,
      paso: 1,
      valorInicial: 50,
    },
    {
      clave: 'grasas_racion',
      nombre: 'Grasas',
      unidad: 'g',
      min: 0,
      max: 100,
      paso: 1,
      valorInicial: 15,
    },
    {
      clave: 'azucares_racion',
      nombre: 'Azúcares',
      unidad: 'g',
      min: 0,
      max: 100,
      paso: 1,
      valorInicial: 5,
    },
  ];

  objetivos = signal<ObjetivosNutricionales>(
    this.obtenerObjetivosIniciales(),
  );

  filtros = signal<FiltrosReverse>({});

  recomendaciones = signal<RecomendacionReverse[]>([]);
  cargando = signal(false);
  error = signal('');
  busquedaRealizada = signal(false);

  readonly estadisticasNutricionales = signal<EstadisticasReverse | null>(null);

  readonly limite = 3;

  readonly imagenPorDefecto = '/images/receta-sin-imagen.jpg';

  readonly objetivosActivos = computed(
    () => Object.keys(this.objetivos()).length,
  );

  private obtenerObjetivosIniciales(): ObjetivosNutricionales {
    const objetivos: ObjetivosNutricionales = {};

    for (const nutriente of this.nutrientes) {
      objetivos[nutriente.clave] = nutriente.valorInicial;
    }
    return objetivos;
  }

  nutrienteActivo(clave: ClaveNutriente): boolean {
    return this.objetivos()[clave] !== undefined;
  }

  alternarNutriente(clave: ClaveNutriente): void {
    this.objetivos.update((actuales) => {
      const nuevos = { ...actuales };

      if (nuevos[clave] !== undefined) {
        delete nuevos[clave];
      } else {
        const nutriente = this.nutrientes.find(
          (n) => n.clave === clave,
        );

        if (nutriente) {
          nuevos[clave] = nutriente.valorInicial;
        }
      }

      return nuevos;
    });

    this.error.set('');
  }

  actualizarObjetivo(
    clave: ClaveNutriente,
    evento: Event,
  ): void {
    const valor = Number(
      (evento.target as HTMLInputElement).value,
    );

    this.objetivos.update((actuales) => ({
      ...actuales,
      [clave]: valor,
    }));
  }

  actualizarFiltro(
    clave: keyof FiltrosReverse,
    evento: Event,
  ): void {
    const texto = (
      evento.target as HTMLInputElement
    ).value.trim();

    this.filtros.update((actuales) => {
      const nuevos = { ...actuales };
      const valor = Number(texto);

      if (
        texto === '' ||
        !Number.isFinite(valor) ||
        valor < 0
      ) {
        delete nuevos[clave];
      } else {
        nuevos[clave] = valor;
      }
      return nuevos;
    });
  }

  restablecer(): void {
    this.peticion?.unsubscribe();

    this.objetivos.set(
      this.obtenerObjetivosIniciales(),
    );

    this.filtros.set({});
    this.recomendaciones.set([]);
    this.busquedaRealizada.set(false);
    this.cargando.set(false);
    this.error.set('');
  }

  buscar(): void {
    this.peticion?.unsubscribe();

    this.error.set('');
    this.recomendaciones.set([]);
    this.busquedaRealizada.set(false);
    this.cargando.set(false);

    if (this.objetivosActivos() === 0) {
      this.error.set(
        'Selecciona al menos un objetivo nutricional.',
      );
      return;
    }

    this.cargando.set(true);

    this.peticion = this.reverseService
      .obtener({
        objetivos: this.objetivos(),
        filtros: this.filtros(),
        limite: this.limite,
      })
      .subscribe({
        next: (recomendaciones) => {
          this.recomendaciones.set(recomendaciones);
          this.busquedaRealizada.set(true);
          this.cargando.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.error.set(
            err.error?.error ??
              'No se pudieron cargar las recomendaciones.',
          );

          this.cargando.set(false);
        },
      });
  }

  actualizarEstadisticas(
    estadisticas: EstadisticasReverse | null
  ): void {
    this.estadisticasNutricionales.set(estadisticas);
  }

  onVerReceta(id: number): void {
    this.router.navigate(['/recetas', id]);
  }

  onImagenError(evento: Event): void {
    const imagen = evento.target as HTMLImageElement;

    if (!imagen.src.endsWith(this.imagenPorDefecto)) {
      imagen.src = this.imagenPorDefecto;
    }
  }

  ngOnDestroy(): void {
    this.peticion?.unsubscribe();
  }
}