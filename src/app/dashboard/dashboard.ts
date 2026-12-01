import { Component } from '@angular/core';
import { DashboardCard } from '../dashboard-card/dashboard-card';

@Component({
  imports: [DashboardCard],
  selector: 'app-dashboard',
  styleUrl: './dashboard.scss',
  templateUrl: './dashboard.html',
})
export class Dashboard {}
