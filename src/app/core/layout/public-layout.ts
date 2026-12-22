import { PRIMARY_OUTLET, type ActivatedRouteSnapshot, type Routes, type UrlTree } from '@angular/router';

/**
 * O `data` da rota que usa o cabeçalho e o rodapé públicos (a Apresentação, decisão 5 da spec da W5): o shell troca as
 * abas do app pela marca, os links da página e "Abrir o Rende". Quem declara a rota espalha este objeto no `data`.
 */
export const PUBLIC_LAYOUT_DATA = { publicLayout: true } as const;

/** A rota ativa, de cima até a folha, pede o cabeçalho público? Lê o `data` de cada nível. */
export function usesPublicLayout(root: ActivatedRouteSnapshot): boolean {
  for (let route: ActivatedRouteSnapshot | null = root; route; route = route.firstChild) {
    if (route.data['publicLayout'] === true) {
      return true;
    }
  }
  return false;
}

/**
 * O cabeçalho certo já no primeiro quadro, antes de o roteador casar a URL (a rota é lazy): se a URL é a raiz e a rota de
 * caminho vazio da configuração declara `PUBLIC_LAYOUT_DATA`, o shell já nasce público. Sem isso ele nasceria com as abas
 * e trocaria de cabeçalho quando a página chegasse, empurrando o conteúdo (DESIGN.md, seção 8: nada pula de lugar).
 */
export function startsOnPublicLayout(routes: Routes, url: UrlTree): boolean {
  const atRoot = !(PRIMARY_OUTLET in url.root.children);
  return atRoot && routes.some((route) => route.path === '' && route.data?.['publicLayout'] === true);
}
