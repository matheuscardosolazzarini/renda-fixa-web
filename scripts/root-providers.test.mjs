// T-379 (W8): todo serviço, store ou token criado na raiz do app vive enquanto a aba viver, inclusive depois de a sessão
// acabar ou a conta trocar. Cada um precisa estar classificado aqui: ou não guarda dado da conta, ou é limpo no fim da
// sessão. Um novo, sem classificação, quebra este teste.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'app');

const NO_ACCOUNT_DATA = 'sem dado da conta';
const CLEARED = 'limpo no fim da sessão';

const CLASSIFIED = {
  AMOUNTS_HIDDEN: NO_ACCOUNT_DATA, // só se os valores estão escondidos
  AccountSwitch: CLEARED, // o aviso armado é esquecido no fim seguinte; o e-mail é lido da sessão
  AuthApi: NO_ACCOUNT_DATA,
  EntryDestination: NO_ACCOUNT_DATA, // só o id da conta que perdeu a sessão, para não dar o endereço dela a outra
  HiddenAmounts: NO_ACCOUNT_DATA, // a preferência do navegador, que continua depois de sair (decisão 4 da W9)
  InterruptedForm: CLEARED, // só o que a pessoa digitou, pela mesma conta: descartado na saída, na troca e em 30 minutos
  PAGE_PROBE: NO_ACCOUNT_DATA,
  PAGE_RELOAD: NO_ACCOUNT_DATA,
  PREVIOUS_ENTRY_PATH: NO_ACCOUNT_DATA, // só a função que lê o histórico da aba na hora; não guarda nada
  PageRestore: CLEARED,
  PortfolioStore: CLEARED,
  RfConfirm: CLEARED, // fecha os diálogos por `RF_CONFIRM_DISMISS`
  RouteFocus: NO_ACCOUNT_DATA,
  SectionAnchors: NO_ACCOUNT_DATA,
  Session: CLEARED,
  SessionDoor: NO_ACCOUNT_DATA, // o caminho da rota e o estado da porta
  SESSION_CHANNEL: NO_ACCOUNT_DATA,
  SESSION_CLOCK: NO_ACCOUNT_DATA,
  SESSION_LOCKS: NO_ACCOUNT_DATA,
  TODAY: NO_ACCOUNT_DATA,
  WholeLoad: CLEARED, // a confirmação que veio do documento anterior, até a tela abrir ou a sessão acabar
  TypedEmail: CLEARED, // o e-mail entre entrar e criar conta: entregue à tela seguinte, e apagado no fim da sessão
};

/** Os jeitos de criar algo na raiz: decoradores, stores do NgRx e tokens com `providedIn`. */
const DECLARATIONS = [
  /@Injectable\(\{\s*providedIn:\s*['"](?:root|platform)['"][^)]*\)\s*export class (\w+)/g,
  /@Service\([^)]*\)\s*export class (\w+)/g,
  /export const (\w+) = signalStore\(\s*\{[^}]*providedIn:\s*['"]root['"]/g,
  /export const (\w+) = new InjectionToken[^(]*\([^;]*?providedIn:\s*['"](?:root|platform)['"]/g,
];

function sources(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return entry.name === 'testing' ? [] : sources(path);
    return /(?<!\.spec|\.stories)\.ts$/.test(entry.name) ? [path] : [];
  });
}

test('T-379 todo provedor de raiz está classificado quanto aos dados da conta', () => {
  const found = [];
  let mentions = 0;
  for (const path of sources(root)) {
    const code = readFileSync(path, 'utf8');
    mentions += code.match(/providedIn:\s*['"](?:root|platform)['"]|@Service\(/g)?.length ?? 0;
    for (const pattern of DECLARATIONS) {
      for (const match of code.matchAll(pattern)) found.push({ name: match[1], file: relative(root, path) });
    }
  }

  assert.equal(found.length, mentions, 'há um provedor de raiz declarado de um jeito que este teste não reconhece');
  assert.deepEqual(
    found.map((item) => item.name).sort(),
    Object.keys(CLASSIFIED).sort(),
    'classifique o provedor novo (ou tire o que não existe mais) em scripts/root-providers.test.mjs',
  );
});
