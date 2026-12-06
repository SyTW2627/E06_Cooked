import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-compatibilidad-info',
  imports: [],
  templateUrl: './compatibilidad-info.html',
  styleUrl: './compatibilidad-info.scss',
})
export class CompatibilidadInfo {
  @Input() pesoNutricional = 70;
  @Input() pesoAfinidad = 30;
}