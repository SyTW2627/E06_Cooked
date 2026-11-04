import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Navbar } from '../../components/navbar/navbar';

@Component({
  imports: [RouterLink, Navbar],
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
