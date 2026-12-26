import { InjectionToken } from '@angular/core';
import type { Observable } from 'rxjs';

/** Quando emite, o `RfConfirm` fecha os diálogos abertos. Quem fornece é o app. */
export const RF_CONFIRM_DISMISS = new InjectionToken<Observable<unknown>>('RF_CONFIRM_DISMISS');
