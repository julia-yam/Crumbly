import { Component, input } from '@angular/core';

@Component({
  selector: 'app-dashboard-card',
  styleUrl: './dashboard-card.scss',
  templateUrl: './dashboard-card.html',
})
export class DashboardCard {
  readonly icon = input.required<string>();
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly variant = input<'pink' | 'cream' | 'peach'>('pink');
}
