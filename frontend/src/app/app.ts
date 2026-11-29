import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AvisoSesion } from './components/aviso-sesion/aviso-sesion';

@Component({
  imports: [RouterOutlet, AvisoSesion],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('frontend');
}
