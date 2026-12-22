import type { ActivatedRouteSnapshot } from '@angular/router';

/**
 * O `data` da rota coringa (`**`): a URL não casou com nenhuma página. O shell lê esta marca para não deixar nenhuma aba
 * como a página atual (`aria-current`), já que `/cdi-e-inflacao/x` não é a CDI e inflação (QA-W5-B09).
 */
export const NOT_FOUND_DATA = { notFound: true } as const;

/** A rota ativa, de cima até a folha, é a página não encontrada? Lê o `data` de cada nível. */
export function isNotFound(root: ActivatedRouteSnapshot): boolean {
  for (let route: ActivatedRouteSnapshot | null = root; route; route = route.firstChild) {
    if (route.data['notFound'] === true) {
      return true;
    }
  }
  return false;
}
