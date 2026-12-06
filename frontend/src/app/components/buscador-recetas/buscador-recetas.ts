import { Component, input, output } from '@angular/core';

@Component({
  imports: [],
  selector: 'app-buscador-recetas',
  styleUrl: './buscador-recetas.scss',
  templateUrl: './buscador-recetas.html',
})
export class BuscadorRecetas {
  valor = input('');
  placeholder = input('Buscar por nombre');
  buscar = output<string>();
}
