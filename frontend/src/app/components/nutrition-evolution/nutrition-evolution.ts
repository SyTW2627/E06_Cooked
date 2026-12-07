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
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from 'chart.js';

import {
  EstadisticasReverse,
  ClaveNutriente,
} from '../../models/reverse-estadisticas';

import {
  ObjetivosNutricionales,
} from '../../models/reverse';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
);

@Component({
  selector: 'app-nutrition-evolution',
  standalone: true,
  templateUrl: './nutrition-evolution.html',
  styleUrl: './nutrition-evolution.scss',
})
export class NutritionEvolution
  implements AfterViewInit, OnChanges, OnDestroy {

  @Input() estadisticas: EstadisticasReverse | null = null;
  @Input() objetivos: ObjetivosNutricionales = {};

  @ViewChild('evolutionCanvas')
  canvas!: ElementRef<HTMLCanvasElement>;

  private chart?: Chart<'line', (number | null)[], string>;

  nutrienteSeleccionado: ClaveNutriente = 'kcal_racion';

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

  ngAfterViewInit(): void {
    this.crearGrafico();
  }

  ngOnChanges(): void {
    this.actualizarGrafico();
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  get unidad(): string {
    return this.nutrientes.find(
      n => n.clave === this.nutrienteSeleccionado
    )?.unidad ?? '';
  }

  get tieneDatos(): boolean {
    return this.estadisticas?.evolucion.some(
      registro =>
        registro[this.nutrienteSeleccionado] != null
    ) ?? false;
  }

  cambiarNutriente(valor: string): void {
    const nutriente = this.nutrientes.find(
      n => n.clave === valor
    );

    if (!nutriente) {
      return;
    }

    this.nutrienteSeleccionado = nutriente.clave;

    this.actualizarGrafico();
  }

  obtenerFechas(): string[] {
    const ahora = new Date();

    const hoy = new Date(Date.UTC(
      ahora.getFullYear(),
      ahora.getMonth(),
      ahora.getDate()
    ));

    if (this.estadisticas?.periodo !== 'all') {
      return Array.from({ length: 7 }, (_, indice) => {
        const fecha = new Date(hoy);

        fecha.setUTCDate(
          fecha.getUTCDate() - 6 + indice
        );

        return fecha.toISOString().slice(0, 10);
      });
    }

    const historial = this.estadisticas.evolucion;

    const primerMes = historial.length > 0
      ? historial[0].fecha
      : hoy.toISOString().slice(0, 7) + '-01';

    const fecha = new Date(primerMes + 'T00:00:00Z');

    fecha.setUTCDate(1);

    const fechas: string[] = [];

    while (fecha.getTime() <= hoy.getTime()) {
      fechas.push(fecha.toISOString().slice(0, 10));

      fecha.setUTCMonth(fecha.getUTCMonth() + 1);
    }

    return fechas;
  }

  obtenerEtiquetas(fechas: string[]): string[] {
    const mensual = this.estadisticas?.periodo === 'all';

    return fechas.map(fecha => {
      const valor = new Date(fecha + 'T00:00:00Z');

      return valor.toLocaleDateString('es-ES', mensual
        ? {
            month: 'short',
            year: 'numeric',
            timeZone: 'UTC',
          }
        : {
            day: 'numeric',
            month: 'short',
            timeZone: 'UTC',
          }
      );
    });
  }

  obtenerMedias(fechas: string[]): (number | null)[] {
    const historial = new Map(
      (this.estadisticas?.evolucion ?? []).map(
        registro => [registro.fecha, registro]
      )
    );

    return fechas.map(fecha =>
      historial.get(fecha)?.[this.nutrienteSeleccionado]
      ?? null
    );
  }

  obtenerObjetivos(fechas: string[]): (number | null)[] {
    const objetivo =
      this.objetivos[this.nutrienteSeleccionado] ?? null;

    return fechas.map(() => objetivo);
  }

  private crearGrafico(): void {
    const fechas = this.obtenerFechas();

    this.chart = new Chart(this.canvas.nativeElement, {
      type: 'line',

      data: {
        labels: this.obtenerEtiquetas(fechas),

        datasets: [
          {
            label: 'Media histórica',
            data: this.obtenerMedias(fechas),
            borderColor: '#4e2a47',
            backgroundColor: '#4e2a47',
            pointBackgroundColor: '#4e2a47',
            pointRadius: 4,
            pointHoverRadius: 6,
            borderWidth: 3,
            tension: 0,
            spanGaps: false,
          },
          {
            label: 'Objetivo nutricional',
            data: this.obtenerObjetivos(fechas),
            borderColor: '#52866a',
            backgroundColor: '#52866a',
            borderDash: [6, 4],
            borderWidth: 2,
            pointRadius: fechas.length === 1 ? 5 : 0,
            pointHoverRadius: 6,
            tension: 0,
            spanGaps: false,
          },
        ],
      },

      options: {
        responsive: true,
        maintainAspectRatio: false,

        interaction: {
          mode: 'index',
          intersect: false,
        },

        scales: {
          x: {
            grid: {
              display: false,
            },
            ticks: {
              color: '#746b73',
              maxRotation: 0,
              maxTicksLimit: 7,
            },
          },

          y: {
            beginAtZero: true,

            title: {
              display: true,
              text: this.unidad,
              color: '#746b73',
            },

            ticks: {
              color: '#746b73',
            },

            grid: {
              color: '#e6dfe4',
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
                const valor = contexto.parsed.y;

                return valor == null
                  ? `${contexto.dataset.label}: Sin datos`
                  : `${contexto.dataset.label}: ${
                      valor.toLocaleString('es-ES')
                    } ${this.unidad}`;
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

    const fechas = this.obtenerFechas();

    this.chart.data.labels =
      this.obtenerEtiquetas(fechas);

    this.chart.data.datasets[0].data =
      this.obtenerMedias(fechas);

    this.chart.data.datasets[1].data =
      this.obtenerObjetivos(fechas);

    this.chart.data.datasets[1].pointRadius =
      fechas.length === 1 ? 5 : 0;

    const ejeY = this.chart.options.scales?.['y'];

    if (ejeY?.title) {
      ejeY.title.text = this.unidad;
    }

    this.chart.update('none');
  }
}