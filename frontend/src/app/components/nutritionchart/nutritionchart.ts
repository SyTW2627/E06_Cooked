import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface SegmentoNutricional {
  etiqueta: string;
  valor: number;
  unidad: string;
  color: string;
}

@Component({
  selector: 'app-nutritionchart',
  imports: [CommonModule],
  templateUrl: './nutritionchart.html',
  styleUrl: './nutritionchart.scss',
})

export class NutritionChart {
  @Input({ required: true }) segmentos: SegmentoNutricional[] = [];
  @Input() centro = '';

  get gradiente(): string {
    const total = this.segmentos.reduce((suma, s) => suma + s.valor, 0);
    if (total === 0) return '#E5DCD8';

    const minimoPorcentaje = 3;
    const proporciones = this.segmentos.map((s) => (s.valor / total) * 100);

    const sobrante = proporciones.reduce(
      (suma, p) => suma + Math.max(0, minimoPorcentaje - p),
      0
    );

    const ajustables = proporciones
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => p > minimoPorcentaje);

    const totalAjustable = ajustables.reduce((suma, { p }) => suma + p, 0);

    const porcentajesFinales = proporciones.map((p, i) => {
      if (p <= minimoPorcentaje) return minimoPorcentaje;
      const quita = totalAjustable > 0 ? (p / totalAjustable) * sobrante : 0;
      return p - quita;
    });

    let acumulado = 0;
    const partes = this.segmentos.map((s, i) => {
      const inicio = acumulado;
      acumulado += porcentajesFinales[i];
      return `${s.color} ${inicio}% ${acumulado}%`;
    });

    return `conic-gradient(${partes.join(', ')})`;
  }
}