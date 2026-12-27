import { DOCUMENT, inject, InjectionToken } from '@angular/core';

/** Carrega o documento de novo, no endereço atual. Trocado nos testes. */
export const PAGE_RELOAD = new InjectionToken<() => void>('PAGE_RELOAD', {
  providedIn: 'root',
  factory: () => {
    const view = inject(DOCUMENT).defaultView;
    return () => {
      view?.location.reload();
    };
  },
});
