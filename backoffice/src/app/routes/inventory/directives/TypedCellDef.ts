import { Directive, Input } from '@angular/core';
import { MatCellDef } from '@angular/material/table';

@Directive({
  selector: '[matCellDef][matCellDefDataSource]',
  standalone: true,
  providers: [{ provide: MatCellDef, useExisting: TypedCellDef }],
})
export class TypedCellDef<T> extends MatCellDef {
  @Input() matCellDefDataSource!: T[] | undefined;

  static ngTemplateContextGuard<T>(
    dir: TypedCellDef<T>, ctx: unknown
  ): ctx is { $implicit: T; index: number } {
    return true;
  }
}
