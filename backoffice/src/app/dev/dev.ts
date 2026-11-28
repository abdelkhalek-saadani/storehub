import {Component} from '@angular/core';
import {
  MatCell,
  MatCellDef,
  MatColumnDef,
  MatHeaderCell,
  MatHeaderCellDef, MatHeaderRow, MatHeaderRowDef, MatRow, MatRowDef,
  MatTable,
  MatTextColumn
} from '@angular/material/table';

@Component({
  selector: 'app-dev',
  imports: [
    MatTable,
    MatColumnDef,
    MatHeaderCell,
    MatHeaderCellDef,
    MatCellDef,
    MatCell,
    MatTextColumn,
    MatHeaderRowDef,
    MatHeaderRow,
    MatRow,
    MatRowDef
  ],
  host: {
    class: 'min-h-screen flex items-center justify-center ',
  },
  template: `
    <div class="w-full max-w-md">
      This is dev page
      <table mat-table [dataSource]="myDataArray">
        <ng-container matColumnDef="id">
          <th mat-header-cell *matHeaderCellDef> ID </th>
          <td mat-cell *matCellDef="let user"> {{user.id}} </td>
        </ng-container>
        <mat-text-column name="fullName" />
        <tr mat-header-row *matHeaderRowDef="columnsToDisplay"></tr>
        <tr mat-row *matRowDef="let myRowData; columns: ['id','fullName']"></tr>
      </table>
    </div>
  `,
})
export default class DevPage {
  myDataArray = [
    {id: 'someid1', fullName: 'some id 1', thirdColumn: true},
    {id: 'someid2', fullName: 'some id 2', thirdColumn: false},
  ];
  columnsToDisplay = ['id', 'fullName'];
}
