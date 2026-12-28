import { DOCUMENT, inject, InjectionToken } from '@angular/core';

/** Passado isso, o servidor conta como fora do ar: a pessoa está esperando com o botão carregando. */
const PROBE_TIMEOUT_MS = 10_000;

/**
 * O servidor entrega a página deste endereço agora? Confere antes de recarregar: sem rede, o navegador trocaria a tela
 * pela página de erro dele. Trocado nos testes.
 */
export const PAGE_PROBE = new InjectionToken<(url: string) => Promise<boolean>>('PAGE_PROBE', {
  providedIn: 'root',
  factory: () => {
    const view = inject(DOCUMENT).defaultView;
    return async (url) => {
      try {
        const signal = AbortSignal.timeout(PROBE_TIMEOUT_MS);
        const response = await view?.fetch(url, { method: 'HEAD', cache: 'no-store', signal });
        return response?.ok === true;
      } catch {
        return false;
      }
    };
  },
});
