// O que cada parte do `npm run e2e:api` roda (D-16). No CI, as partes vão para máquinas diferentes, cada uma com a sua
// stack; sem `--parte`, os projetos das duas rodam em sequência na mesma stack. Só módulos nativos do Node.

/** Os projetos pedidos ao Playwright. Os que eles exigem antes (`api-pronta`, `api-vazia`, `j01`, `api-dados`) vêm juntos. */
export const PARTS = {
  carteira: ['chromium-api', 'firefox', 'escritas'],
  contas: ['conta', 'conta-firefox', 'conta-login-parado'],
};

/** A parte pedida em `--parte=<nome>`, ou `undefined` para tudo. Um nome desconhecido falha, em vez de rodar outra coisa. */
export function readPart(args) {
  const own = args.includes('--') ? args.slice(0, args.indexOf('--')) : args;
  const asked = own.filter((arg) => arg.startsWith('--parte'));
  if (asked.length === 0) {
    return undefined;
  }
  const name = asked[0].slice('--parte='.length);
  if (asked.length > 1 || !asked[0].startsWith('--parte=') || !Object.hasOwn(PARTS, name)) {
    throw new Error(`Use --parte=${Object.keys(PARTS).join(' ou --parte=')} (veio "${asked.join(' ')}").`);
  }
  return name;
}

export function projectsOf(part) {
  return part === undefined ? Object.values(PARTS).flat() : PARTS[part];
}
