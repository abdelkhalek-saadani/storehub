import { Directive, Input } from '@angular/core';
import {MatCellDef, MatTableDataSource} from '@angular/material/table';
import {MatPaginator} from '@angular/material/paginator';

@Directive({
  selector: '[matCellDef][matCellDefDataSource]',
  standalone: true,
  providers: [{ provide: MatCellDef, useExisting: TypedCellDef }],
})
export class TypedCellDef<T> extends MatCellDef {
  @Input() matCellDefDataSource!: T[] | MatTableDataSource<T, MatPaginator>  | undefined;

  static ngTemplateContextGuard<T>(
    dir: TypedCellDef<T>, ctx: unknown
  ): ctx is { $implicit: T; index: number } {
    return true;
  }
}
