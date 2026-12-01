import { Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { ReservationsList } from './reservations-list';
import { SlotConfigsList } from './slot-configs-list';
import { SlotsList } from './slots-list';

@Component({
  selector: 'app-slots-page',
  imports: [MatTabsModule, SlotsList, SlotConfigsList, ReservationsList],
  template: `
    <h1>Delivery slots</h1>
    <!-- Tab content loads on first visit and reloads when you come back to it -->
    <mat-tab-group animationDuration="0ms">
      <mat-tab label="Slots">
        <ng-template matTabContent><app-slots-list /></ng-template>
      </mat-tab>
      <mat-tab label="Weekly schedule">
        <ng-template matTabContent><app-slot-configs-list /></ng-template>
      </mat-tab>
      <mat-tab label="Reservations">
        <ng-template matTabContent><app-reservations-list /></ng-template>
      </mat-tab>
    </mat-tab-group>
  `,
  styles: `
    :host {
      display: block;
    }
    h1 {
      margin: 0 0 8px;
    }
  `,
})
export class SlotsPage {}
