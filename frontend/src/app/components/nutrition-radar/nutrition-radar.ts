import {
  Component,
  Input,
  ViewChild,
  ElementRef,
  AfterViewInit,
  OnChanges,
  OnDestroy,
} from '@angular/core';

import {
  Chart,
  RadarController,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';

import {
  ClaveNutriente,
  NutrientesEstadisticas,
} from '../../models/reverse-estadisticas';

import {
  ObjetivosNutricionales,
} from '../../models/reverse';

Chart.register(
  RadarController,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
);

@Component({
  selector: 'app-nutrition-radar',
  standalone: true,
  templateUrl: './nutrition-radar.html',
  styleUrl: './nutrition-radar.scss',
})
export class NutritionRadar
  implements AfterViewInit, OnChanges, OnDestroy {

  @Input() medias: NutrientesEstadisticas | null = null;
  @Input() objetivos: ObjetivosNutricionales = {};

  @ViewChild('radarCanvas')
  canvas!: ElementRef<HTMLCanvasElement>;

  private chart?: Chart<'radar', (number | null)[], string>;

  readonly nutrientes: {
    clave: ClaveNutriente;
    nombre: string;
    unidad: string;
    maximo: number;
  }[] = [
    {
      clave: 'kcal_racion',
      nombre: 'Calorías',
      unidad: 'kcal',
      maximo: 2000,
    },
    {
      clave: 'proteinas_racion',
      nombre: 'Proteínas',
      unidad: 'g',
      maximo: 100,
    },
    {
      clave: 'hidratos_racion',
      nombre: 'Hidratos',
      unidad: 'g',
      maximo: 200,
    },
    {
      clave: 'grasas_racion',
      nombre: 'Grasas',
      unidad: 'g',
      maximo: 100,
    },
    {
      clave: 'azucares_racion',
      nombre: 'Azúcares',
      unidad: 'g',
      maximo: 100,
    },
  ];

  ngAfterViewInit(): void {
    this.crearGrafico();
  }

  ngOnChanges(): void {
    this.actualizarGrafico();
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  obtenerMaximo(indice: number): number {
    const nutriente = this.nutrientes[indice];

    const media = this.medias?.[nutriente.clave] ?? 0;
    const objetivo = this.objetivos[nutriente.clave] ?? 0;

    const referencia = Math.max(
      media,
      objetivo,
      nutriente.maximo * 0.1
    );

    const intervalo =
      nutriente.clave === 'kcal_racion' ? 100 : 10;

    return Math.ceil(
      (referencia * 1.2) / intervalo
    ) * intervalo;
  }

  normalizar(
    valor: number | null | undefined,
    maximo: number
  ): number | null {
    if (valor === null || valor === undefined) {
      return null;
    }

    return (valor / maximo) * 100;
  }

  obtenerDatos(
    tipo: 'media' | 'objetivo'
  ): (number | null)[] {
    return this.nutrientes.map((nutriente, indice) => {

      const valor = tipo === 'media'
        ? this.medias?.[nutriente.clave]
        : this.objetivos[nutriente.clave];

      return this.normalizar(
        valor,
        this.obtenerMaximo(indice)
      );
    });
  }

  get tieneDatos(): boolean {
    return this.nutrientes.some(nutriente =>
      this.medias?.[nutriente.clave] != null
    );
  }

  private crearGrafico(): void {
    this.chart = new Chart(this.canvas.nativeElement, {
      type: 'radar',

      data: {
        labels: this.nutrientes.map(n => n.nombre),

        datasets: [
          {
            label: 'Media histórica',
            data: this.obtenerDatos('media'),
            backgroundColor: 'rgba(78, 42, 71, 0.20)',
            borderColor: '#4e2a47',
            pointBackgroundColor: '#4e2a47',
            pointBorderColor: '#ffffff',
            pointRadius: 4,
            borderWidth: 2,
            fill: true,
            spanGaps: false,
          },
          {
            label: 'Objetivo nutricional',
            data: this.obtenerDatos('objetivo'),
            backgroundColor: 'rgba(82, 134, 106, 0.15)',
            borderColor: '#52866a',
            pointBackgroundColor: '#52866a',
            pointBorderColor: '#ffffff',
            pointRadius: 4,
            borderWidth: 2,
            borderDash: [5, 3],
            fill: this.obtenerDatos('objetivo')
              .every(valor => valor !== null),
            spanGaps: false,
          },
        ],
      },

      options: {
        responsive: true,
        maintainAspectRatio: false,

        scales: {
          r: {
            min: 0,
            max: 100,

            ticks: {
              stepSize: 25,
              display: false,
            },

            grid: {
              color: '#e6dfe4',
            },

            angleLines: {
              color: '#e6dfe4',
            },

            pointLabels: {
              color: '#4e2a47',
              font: {
                size: 12,
                weight: 'bold',
              },
              callback: (etiqueta, indice) => [
                String(etiqueta),
                `${this.obtenerMaximo(indice)} ${this.nutrientes[indice].unidad}`,
              ],
            },
          },
        },

        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              color: '#746b73',
              padding: 18,
            },
          },

          tooltip: {
            callbacks: {
              label: contexto => {
                const nutriente =
                  this.nutrientes[contexto.dataIndex];

                const valor = contexto.datasetIndex === 0
                  ? this.medias?.[nutriente.clave]
                  : this.objetivos[nutriente.clave];

                const texto = valor == null
                  ? 'Sin datos'
                  : `${valor.toLocaleString('es-ES')} ${nutriente.unidad}`;

                return `${contexto.dataset.label}: ${texto}`;
              },
            },
          },
        },
      },
    });
  }

  private actualizarGrafico(): void {
    if (!this.chart) {
      return;
    }

    this.chart.data.datasets[0].data =
      this.obtenerDatos('media');

    const objetivos = this.obtenerDatos('objetivo');

    this.chart.data.datasets[1].data = objetivos;

    this.chart.data.datasets[1].fill =
      objetivos.every(valor => valor !== null);

    this.chart.update('none');
  }
}