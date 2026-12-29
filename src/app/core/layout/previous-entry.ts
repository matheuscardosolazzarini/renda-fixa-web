import { DOCUMENT, inject, InjectionToken } from '@angular/core';

/**
 * O caminho da tela que "Voltar" abriria agora, sem sair deste documento; `null` quando não dá para saber: não há entrada
 * atrás, ela é de outro documento, ou o navegador não tem a Navigation API. Trocado nos testes.
 */
export const PREVIOUS_ENTRY_PATH = new InjectionToken<() => string | null>('PREVIOUS_ENTRY_PATH', {
  providedIn: 'root',
  factory: () => {
    // `Partial`: o Safari antes do 26.2 e o Firefox antes do 147 não a têm.
    const view: Partial<Window> | null = inject(DOCUMENT).defaultView;
    return () => {
      const index = view?.navigation?.currentEntry?.index ?? 0;
      const entry = view?.navigation?.entries()[index - 1];
      return entry?.sameDocument && entry.url !== null ? new URL(entry.url).pathname : null;
    };
  },
});
