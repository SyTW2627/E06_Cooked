import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  imports: [RouterLink, RouterLinkActive],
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
}
