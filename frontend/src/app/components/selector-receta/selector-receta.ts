import { Component, OnInit, inject, output, signal } from '@angular/core';
import { RecetaResumen } from '../../models/catalogo';
import { RecetasService } from '../../services/recetas.service';

@Component({
  selector: 'app-selector-receta',
  templateUrl: './selector-receta.html',
  styleUrl: './selector-receta.scss',
})
export class SelectorReceta implements OnInit {
  private recetasService = inject(RecetasService);

  recetaElegida = output<RecetaResumen>();
  cerrar = output<void>();

  recetas = signal<RecetaResumen[]>([]);
  cargando = signal(true);
  error = signal('');

  ngOnInit(): void {
    this.buscar('');
  }

  buscar(texto: string): void {
    this.cargando.set(true);
    this.error.set('');

    this.recetasService
      .listar({ q: texto.trim(), categorias: [], tiempoMax: '', pagina: 1 })
      .subscribe({
        next: (pagina) => {
          this.recetas.set(pagina.items);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar las recetas');
          this.cargando.set(false);
        },
      });
  }

  elegir(receta: RecetaResumen): void {
    this.recetaElegida.emit(receta);
  }
}