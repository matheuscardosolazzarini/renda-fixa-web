/** As rotas que o contrato da API marca com `Bearer`; um teste confere a lista com o snapshot (UI-12). */
export const WALLET_PATHS: readonly string[] = ['/api/Assets', '/api/Positions', '/api/Portfolio'];

/**
 * O pedido é de uma rota da carteira, na própria origem? Só aceita caminho que começa com uma única `/`, e lê o caminho
 * como o navegador o leria (`new URL` resolve `..` e `\`): URL absoluta e `//host` nunca passam.
 */
export function isWalletUrl(url: string, origin: string): boolean {
  if (!url.startsWith('/') || url.startsWith('//')) {
    return false;
  }
  const parsed = new URL(url, origin);
  return (
    parsed.origin === origin &&
    WALLET_PATHS.some((path) => parsed.pathname === path || parsed.pathname.startsWith(`${path}/`))
  );
}
