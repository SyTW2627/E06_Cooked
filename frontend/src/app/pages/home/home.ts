import { inject, signal } from '@angular/core';
import { Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Navbar } from '../../components/navbar/navbar';
import { Search } from '../../components/search/search';
import { RecetasService } from '../../services/recetas.service';

@Component({
  imports: [RouterLink, Navbar, Search],
  selector: 'app-home',
  styleUrl: './home.scss',
  templateUrl: './home.html',
})
export class Home {
  currentStep = 3;
  totalSteps = 7;

  get progress(): number {
    return (this.currentStep / this.totalSteps) * 100;
  }

  onSearch(searchText: string): void {
    console.log('Buscar:', searchText);
  }

  private router = inject(Router);
  private recetasService = inject(RecetasService);

  buscando = signal(false);
  errorBusqueda = signal('');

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

        if (pagina.items.length === 0) {
          this.errorBusqueda.set('No se encontraron recetas con ese nombre.');
          return;
        }

        const receta = pagina.items[0];

        this.router.navigate(['/recetas', receta.id]);
      },
      error: () => {
        this.buscando.set(false);
        this.errorBusqueda.set('No se pudo realizar la búsqueda.');
      },
    });
  }
}
