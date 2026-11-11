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

    let acumulado = 0;
    const partes = this.segmentos.map((s) => {
      const inicio = (acumulado / total) * 100;
      acumulado += s.valor;
      const fin = (acumulado / total) * 100;
      return `${s.color} ${inicio}% ${fin}%`;
    });

    return `conic-gradient(${partes.join(', ')})`;
  }
}