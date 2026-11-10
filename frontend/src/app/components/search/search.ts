import { Component } from '@angular/core';
import { EventEmitter, Output } from '@angular/core';

@Component({
  imports: [],
  selector: 'app-search',
  styleUrl: './search.scss',
  templateUrl: './search.html',
})
export class Search {
  searchText = '';

  @Output() searchEvent = new EventEmitter<string>();

  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchText = input.value;
  }

  search(): void {
    const texto = this.searchText.trim();

    if (texto) {
      this.searchEvent.emit(texto);
    }
  }
}
