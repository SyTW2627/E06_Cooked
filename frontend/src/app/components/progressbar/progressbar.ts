import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-progressbar',
  templateUrl: './progressbar.html',
  styleUrl: './progressbar.scss',
})
export class ProgressBar {
  @Input({ required: true }) actual = 0;
  @Input({ required: true }) total = 1;
  @Input() color = '#1fc535';

  get porcentaje(): number {
    if (this.total <= 0) return 0;
    return Math.min(100, Math.max(0, (this.actual / this.total) * 100));
  }
}