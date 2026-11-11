import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Navbar } from '../../components/navbar/navbar';
import { IngredienteReceta, Receta } from '../../models/receta';
import { RecetasService } from '../../services/recetas.service';
import { Resenas } from '../../components/resenas/resenas';

@Component({
  selector: 'app-receta-detalle',
  imports: [RouterLink, Navbar, Resenas],
  templateUrl: './receta-detalle.html',
  styleUrl: './receta-detalle.scss',
})
export class RecetaDetalle implements OnInit {
  private route = inject(ActivatedRoute);
  private recetasService = inject(RecetasService);

  receta = signal<Receta | null>(null);
  cargando = signal(true);
  error = signal('');

  racionesElegidas = signal<number | null>(null);

  dificultades: Record<string, string> = {
    facil: 'Fácil',
    media: 'Media',
    dificil: 'Difícil',
  };

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    this.recetasService.obtener(id).subscribe({
      next: (receta) => {
        this.receta.set(receta);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(err.status === 404 ? 'Receta no encontrada' : 'No se pudo cargar la receta');
        this.cargando.set(false);
      },
    });
  }

  actualizarValoracion(): void {
    const actual = this.receta();
    if (!actual) return;

    this.recetasService.obtener(actual.id).subscribe({
      next: (receta) => this.receta.set(receta),
    });
  }

  raciones(r: Receta): number {
    return this.racionesElegidas() ?? r.raciones;
  }

  cambiarRaciones(r: Receta, paso: number): void {
    this.racionesElegidas.set(Math.min(100, Math.max(1, this.raciones(r) + paso)));
  }

  cantidad(i: IngredienteReceta, r: Receta): string {
    if (i.cantidad === null) return '';
    const escalada = (i.cantidad * this.raciones(r)) / r.raciones;
    const numero = escalada.toLocaleString('es-ES', { maximumFractionDigits: 1 });
    return `${numero} ${i.unidad ?? ''}`.trim();
  }

  nutrientes(r: Receta): { etiqueta: string; texto: string }[] {
    const p = r.nutricion.por_racion;
    const dato = (v: number | null, unidad = '') =>
      v === null ? '–' : `~${v.toLocaleString('es-ES')}${unidad}`;

    return [
      { etiqueta: 'kcal', texto: dato(p.kcal) },
      { etiqueta: 'proteínas', texto: dato(p.proteinas_g, ' g') },
      { etiqueta: 'hidratos', texto: dato(p.hidratos_g, ' g') },
      { etiqueta: 'grasas', texto: dato(p.grasas_g, ' g') },
    ];
  }
}