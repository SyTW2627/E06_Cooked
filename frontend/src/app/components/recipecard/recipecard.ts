import { Component, EventEmitter, Input, Output, OnChanges } from '@angular/core';
import { NutritionChart, SegmentoNutricional } from '../nutritionchart/nutritionchart';
import { Receta } from '../../models/receta';
import { ETIQUETA_DIFICULTAD } from '../../models/catalogo';
import { IndicadorAfinidad } from '../indicador-afinidad/indicador-afinidad';

@Component({
  selector: 'app-recipecard',
  imports: [NutritionChart, IndicadorAfinidad],
  templateUrl: './recipecard.html',
  styleUrl: './recipecard.scss',
})
export class RecipeCard implements OnChanges{
  @Input({ required: true }) receta!: Receta;
  @Input() etiqueta = 'RECETA DEL DÍA';
  @Input() esFavorita = false;
  @Input() imagenPorDefecto = '/images/receta-sin-imagen.jpg';

  @Output() verReceta = new EventEmitter<number>();
  @Output() favoritoCambiado = new EventEmitter<{ id: number; favorita: boolean }>();

  readonly etiquetaDificultad = ETIQUETA_DIFICULTAD;

  imagenActual = '';

  ngOnChanges(): void {
    this.imagenActual = this.receta?.imagen_url ?? this.imagenPorDefecto;
  }

  onImagenError(): void {
    this.imagenActual = this.imagenPorDefecto;
  }

  get rating(): string {
    return this.receta.valoracion_media.toFixed(1);
  }

  get segmentosNutricion(): SegmentoNutricional[] {
    const p = this.receta.nutricion.por_racion;
    const segmentos: SegmentoNutricional[] = [];

    if (p.kcal !== null) {
      segmentos.push({ etiqueta: 'Calorías', valor: p.kcal, unidad: 'kcal', color: '#4E2A47' });
    }
    if (p.azucares_g !== null) {
      segmentos.push({ etiqueta: 'Azúcares', valor: p.azucares_g, unidad: 'g', color: '#C6A15B' });
    }
    if (p.grasas_g !== null) {
      segmentos.push({ etiqueta: 'Grasas', valor: p.grasas_g, unidad: 'g', color: '#B99BAF' });
    }

    return segmentos;
  }

  onFavorito(): void {
    this.favoritoCambiado.emit({ id: this.receta.id, favorita: !this.esFavorita });
  }

  onVerReceta(): void {
    this.verReceta.emit(this.receta.id);
  }
}