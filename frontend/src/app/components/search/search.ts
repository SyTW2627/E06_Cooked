import { Component, signal, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { EventEmitter, Output } from '@angular/core';
import { RecetasService } from '../../services/recetas.service';

@Component({
  imports: [],
  selector: 'app-search',
  styleUrl: './search.scss',
  templateUrl: './search.html',
})
export class Search {
  private router = inject(Router);
  private recetasService = inject(RecetasService);

  searchText = '';
  buscando = signal(false);
  errorBusqueda = signal('');

  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchText = input.value;
  }

  search(): void {
    const texto = this.searchText.trim();

    if (texto) {
      this.buscar(texto);
    }
  }

  buscar(texto: string): void {
    this.buscando.set(true);
    this.errorBusqueda.set('');

    this.recetasService.listar({
      q: texto,
      categorias: [],
      tiempoMax: '',
      pagina: 1,
    }).subscribe({
      next: (pagina) => {
        this.buscando.set(false);

        if (pagina.total === 0) {
          this.errorBusqueda.set('No se encontraron recetas con ese nombre.');
          return;
        }

        if (pagina.total === 1) {
          const receta = pagina.items[0];
          this.router.navigate(['/recetas', receta.id]);
          return;
        }

        this.router.navigate(['/recetas'], { queryParams: { q: texto } });
      },
      error: () => {
        this.buscando.set(false);
        this.errorBusqueda.set('No se pudo realizar la búsqueda.');
      },
    });
  }
}
