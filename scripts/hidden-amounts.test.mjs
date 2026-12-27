// T-459 (W9, UI-19): todo valor em reais da pessoa passa por um componente que sabe se esconder. Uma tela nova que
// escrevesse reais por fora (pelo pipe, pelo `Intl` ou à mão) mostraria o valor com "Esconder valores" ligado, sem ninguém
// notar. As exceções são estas, e cada uma diz por quê.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'app');

const FORBIDDEN = [
  {
    what: 'RfCurrencyPipe ou rfCurrency',
    pattern: /\bRfCurrencyPipe\b|\brfCurrency\b/,
    allowed: [
      'features/apresentacao/components/presentation-compare.html', // exemplo inventado (decisão 6)
      'features/apresentacao/components/presentation-compare.ts',
      'shared/format/rf-currency.pipe.ts',
      'shared/ui/rf-amount/rf-amount.ts',
      'shared/ui/rf-composition-bar/rf-composition-bar.ts',
      'shared/ui/rf-money/rf-money.ts',
    ],
  },
  {
    what: "style: 'currency' ou currency: 'BRL'",
    pattern: /style:\s*['"`]currency['"`]|currency:\s*['"`]|\bCurrencyPipe\b|\bformatCurrency\b|\|\s*currency\b/,
    allowed: ['shared/format/rf-currency.pipe.ts'],
  },
  {
    what: 'o texto R$',
    pattern: /R\$(?!\{)/,
    allowed: [
      'features/depositos/pages/deposit-create-page.html', // o prefixo do campo "Valor" (decisão 2)
      'features/investimentos/components/investment-form.html', // idem
      'features/sobre/components/about-decisions.ts', // a precisão do cálculo, com valores que não são da pessoa
      'shared/ui/rf-composition-bar/rf-composition-bar.ts', // acha o símbolo no texto já formatado
    ],
  },
  {
    // Um número formatado à mão, sem "R$", também seria o valor da pessoa à mostra.
    what: 'outro formatador de número',
    pattern: /\bNumberFormat\b|\btoLocaleString\b|\btoFixed\b|\bDecimalPipe\b|\bformatNumber\b|\|\s*number\b/,
    allowed: [
      'shared/format/rf-currency.pipe.ts',
      'shared/format/rf-integer.pipe.ts',
      'shared/format/rf-percent.pipe.ts',
    ],
  },
  {
    // `{{ x.totalNetAmount }}` ou `{{ gain().amount }}` cru, ou com um pipe qualquer. Pelo nome: um campo em reais chamado de
    // outro jeito, como o `value` do modelo do gráfico, passa por aqui.
    what: 'interpolação de um campo em reais da API',
    pattern: /\{\{[^}]*([Aa]mount|[Yy]ield)\b(\(\))?!?\s*(\||\}\})/,
    allowed: [],
  },
  {
    // O mesmo campo ligado a um atributo ou ao texto do elemento. Os componentes de valor recebem o número por `[value]`.
    what: 'campo em reais ligado a um atributo ou ao texto',
    pattern: /\[(attr\.[\w-]+|textContent|innerText|innerHTML|title|ariaLabel)\]="[^"]*([Aa]mount|[Yy]ield)\b/,
    allowed: [],
  },
];

/** O código sem comentários: eles citam "R$" à vontade. Uma `//` dentro de texto (um endereço) não abre comentário. */
function withoutComments(source, file) {
  if (file.endsWith('.html')) return source.replace(/<!--[\s\S]*?-->/g, '');
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

function sources(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return entry.name === 'testing' ? [] : sources(path);
    return /(?<!\.spec|\.stories)\.ts$|\.html$/.test(entry.name) ? [path] : [];
  });
}

for (const { what, pattern, allowed } of FORBIDDEN) {
  test(`T-459 ${what}: só nos arquivos da lista, e a lista não tem sobra`, () => {
    const found = sources(root)
      .filter((path) => pattern.test(withoutComments(readFileSync(path, 'utf8'), path)))
      .map((path) => relative(root, path).replaceAll('\\', '/'))
      .sort();

    assert.deepEqual(found, [...allowed].sort());
  });
}
