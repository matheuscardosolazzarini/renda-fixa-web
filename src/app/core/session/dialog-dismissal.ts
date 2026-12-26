import { inject, Provider } from '@angular/core';
import { RF_CONFIRM_DISMISS } from '../../shared/ui/rf-confirm-dialog/rf-confirm-dismiss';
import { Session } from './session';

/** Fim da sessão ou troca de conta fecham os diálogos abertos, sem a sessão puxar o CDK Dialog para o bundle inicial. */
export function provideDialogDismissal(): Provider {
  return { provide: RF_CONFIRM_DISMISS, useFactory: () => inject(Session).generationOver };
}
