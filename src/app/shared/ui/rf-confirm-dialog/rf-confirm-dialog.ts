import { ChangeDetectionStrategy, Component, inject, Injectable } from '@angular/core';
import { DIALOG_DATA, Dialog, DialogConfig, DialogRef } from '@angular/cdk/dialog';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, map } from 'rxjs';
import { RfButton } from '../rf-button/rf-button';
import { RF_CONFIRM_DISMISS } from './rf-confirm-dismiss';

export interface RfConfirmOptions {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
}

interface RfConfirmDialogData extends RfConfirmOptions {
  readonly titleId: string;
  readonly messageId: string;
}

@Component({
  selector: 'rf-confirm-dialog',
  imports: [RfButton],
  templateUrl: './rf-confirm-dialog.html',
  styleUrl: './rf-confirm-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-confirm-dialog' },
})
export class RfConfirmDialog {
  protected readonly options = inject<RfConfirmDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);

  protected cancel(): void {
    this.dialogRef.close(false);
  }

  protected confirm(): void {
    this.dialogRef.close(true);
  }
}

@Injectable({ providedIn: 'root' })
export class RfConfirm {
  private readonly dialog = inject(Dialog);
  private nextDialogId = 0;

  constructor() {
    inject(RF_CONFIRM_DISMISS, { optional: true })
      ?.pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.dialog.closeAll();
      });
  }

  open(options: RfConfirmOptions): Observable<boolean> {
    const id = ++this.nextDialogId;
    const data: RfConfirmDialogData = {
      ...options,
      titleId: `rf-confirm-dialog-${String(id)}-title`,
      messageId: `rf-confirm-dialog-${String(id)}-message`,
    };
    const config = new DialogConfig<RfConfirmDialogData, DialogRef<boolean, RfConfirmDialog>>();
    config.data = data;
    config.role = 'alertdialog';
    config.ariaModal = true;
    config.ariaLabelledBy = data.titleId;
    config.ariaDescribedBy = data.messageId;
    config.autoFocus = '[data-confirm-cancel]';
    config.restoreFocus = true;
    config.backdropClass = 'rf-confirm-dialog-backdrop';

    return this.dialog
      .open<boolean, RfConfirmDialogData, RfConfirmDialog>(RfConfirmDialog, config)
      .closed.pipe(map((result) => result === true));
  }
}
