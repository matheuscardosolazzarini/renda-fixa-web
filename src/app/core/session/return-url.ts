/** As rotas do app para onde dá para voltar. `/entrar`, `/criar-conta` e `/api` ficam de fora. */
const APP_SEGMENTS: ReadonlySet<string> = new Set([
  'inicio',
  'investimentos',
  'depositos',
  'cdi-e-inflacao',
  'sobre-o-projeto',
]);
const MAX_LENGTH = 2000;
const CONTROL_CHARACTER = /\p{Cc}/u;

/**
 * O endereço de volta que se pode seguir (`?voltar=`), já normalizado, ou `null`. Só caminho do próprio app: começa com
 * uma única `/`, sem `\` nem caractere de controle, na mesma origem, e o primeiro segmento, lido depois de `..` e
 * `%2e%2e` resolvidos, é uma rota conhecida. Devolve o caminho e a consulta, para o `Router`, nunca para `location`.
 */
export function safeReturnUrl(value: unknown, origin: string): string | null {
  if (typeof value !== 'string' || value.length > MAX_LENGTH) return null;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\') || CONTROL_CHARACTER.test(value)) {
    return null;
  }
  const url = new URL(value, origin);
  if (url.origin !== origin || !APP_SEGMENTS.has(url.pathname.split('/')[1] ?? '')) return null;
  return `${url.pathname}${url.search}`;
}
