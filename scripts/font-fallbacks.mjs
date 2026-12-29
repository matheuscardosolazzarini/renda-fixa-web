// Calcula as fontes reserva (DESIGN.md, seção 5): `@font-face` com `local()` e a medida ajustada à da fonte do app, para a
// chegada dos .woff2 não mudar a quebra de linha.
//   node scripts/font-fallbacks.mjs                   gera src/styles/tokens/_font-fallbacks.scss com as medidas guardadas
//   node scripts/font-fallbacks.mjs --medir           antes, mede de novo as fontes do app (node_modules/@fontsource)
//   node scripts/font-fallbacks.mjs --medir <pasta>   e também as fontes locais, dos .ttf da pasta
// As medidas ficam em font-fallbacks.json, com o SHA-256 de cada arquivo. A largura é a do texto desenhado pelo Chromium do
// Playwright, que já conta o ajuste entre pares de letras (kerning); a altura sai da tabela `hhea` do arquivo.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { format, resolveConfig } from 'prettier';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const measuresPath = join(root, 'scripts', 'font-fallbacks.json');
const appFontsDir = join(root, 'node_modules', '@fontsource');
export const outputPath = join(root, 'src', 'styles', 'tokens', '_font-fallbacks.scss');

// As amostras são textos do app, fixos aqui: mudar um texto da tela não muda a medida da reserva.
const HEADINGS =
  'Saiba quanto o seu dinheiro rende de verdade. O extrato mostra um valor. Você recebe outro. Como o Rende ajuda você. ' +
  'Começar leva poucos minutos. Dúvidas comuns. Meus investimentos. Seus depósitos. Quanto você receberia ao longo do tempo. ' +
  'Para onde vai o seu dinheiro. No vencimento. Cadastrar investimento. Registrar depósito. CDI e inflação. Entrar. Criar conta.';
const TEXT =
  'Junte seus CDBs, LCIs, LCAs e títulos do Tesouro em um lugar só e veja quanto fica para você depois do Imposto de Renda e do IOF. ' +
  'O banco costuma mostrar o saldo bruto. Na hora do resgate, saem o Imposto de Renda e, nos primeiros 30 dias, o IOF. ' +
  'O Rende faz essa conta por você, investimento por investimento.';
const NUMBERS = 'R$ 1.234.567,89 100,00% 30/11/2026';
const SAMPLES = { heading: HEADINGS, body: TEXT, mono: NUMBERS };

/** As fontes locais, e os nomes pelos quais o `local()` as acha: o completo e o PostScript. */
const LOCALS = {
  arial: { file: 'arial.ttf', names: ['Arial', 'ArialMT'] },
  arialBold: { file: 'arialbd.ttf', names: ['Arial Bold', 'Arial-BoldMT'] },
  liberationSans: { file: 'LiberationSans-Regular.ttf', names: ['Liberation Sans', 'LiberationSans'] },
  liberationSansBold: { file: 'LiberationSans-Bold.ttf', names: ['Liberation Sans Bold', 'LiberationSans-Bold'] },
  roboto: { file: 'Roboto-Regular.ttf', names: ['Roboto', 'Roboto-Regular'] },
  consolas: { file: 'consola.ttf', names: ['Consolas'] },
  courierNew: { file: 'cour.ttf', names: ['Courier New', 'CourierNewPSMT'] },
  liberationMono: { file: 'LiberationMono-Regular.ttf', names: ['Liberation Mono', 'LiberationMono'] },
  droidSansMono: { file: 'DroidSansMono.ttf', names: ['Droid Sans Mono', 'DroidSansMono'] },
};

// As locais da mesma lista dividem a face, e por isso precisam ter as mesmas larguras (`render` confere). A ordem é a de uso.
const REGULAR = ['arial', 'liberationSans'];
const BOLD = ['arialBold', 'liberationSansBold'];
const FAMILIES = [
  {
    app: 'Space Grotesk',
    token: 'heading',
    file: (weight) => `space-grotesk/files/space-grotesk-latin-${weight}-normal`,
    weights: [500, 600],
    fallbacks: [
      { name: 'Arial', weights: { 500: REGULAR, 600: BOLD } },
      { name: 'Roboto', weights: { 500: ['roboto'], 600: ['roboto'] } },
    ],
  },
  {
    app: 'Inter',
    token: 'body',
    file: (weight) => `inter/files/inter-latin-${weight}-normal`,
    weights: [400, 500, 600],
    fallbacks: [
      { name: 'Arial', weights: { 400: REGULAR, 500: REGULAR, 600: BOLD } },
      { name: 'Roboto', weights: { 400: ['roboto'], 500: ['roboto'], 600: ['roboto'] } },
    ],
  },
  {
    app: 'JetBrains Mono',
    token: 'mono',
    file: (weight) => `jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal`,
    weights: [400, 500],
    fallbacks: [
      { name: 'Consolas', weights: { 400: ['consolas'], 500: ['consolas'] } },
      {
        name: 'Courier',
        weights: {
          400: ['courierNew', 'liberationMono', 'droidSansMono'],
          500: ['courierNew', 'liberationMono', 'droidSansMono'],
        },
      },
    ],
  },
];

const WOFF = 0x774f4646;

/** A altura da linha da fonte, em relação ao corpo da letra (1 = 1em), da tabela `hhea` de um .ttf ou .woff. */
function readHeights(file) {
  const woff = file.readUInt32BE(0) === WOFF;
  const table = (wanted) => {
    for (let index = 0; index < file.readUInt16BE(woff ? 12 : 4); index += 1) {
      const at = woff ? 44 + index * 20 : 12 + index * 16;
      if (file.toString('latin1', at, at + 4) !== wanted) continue;
      const offset = file.readUInt32BE(at + (woff ? 4 : 8));
      const stored = file.readUInt32BE(at + (woff ? 8 : 12));
      const data = file.subarray(offset, offset + stored);
      return woff && stored < file.readUInt32BE(at + 12) ? inflateSync(data) : data;
    }
    throw new Error(`A fonte não tem a tabela ${wanted}.`);
  };
  const unitsPerEm = table('head').readUInt16BE(18);
  const hhea = table('hhea');
  return {
    ascent: hhea.readInt16BE(4) / unitsPerEm,
    descent: -hhea.readInt16BE(6) / unitsPerEm,
    lineGap: hhea.readInt16BE(8) / unitsPerEm,
  };
}

/** Roda no navegador: a largura média por caractere de cada amostra, em relação ao corpo da letra. */
async function measureInBrowser({ base64, samples }) {
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  const face = await new FontFace('medida', bytes).load();
  document.fonts.add(face);
  const context = document.createElement('canvas').getContext('2d');
  context.font = '1000px medida';
  const widths = Object.fromEntries(
    Object.entries(samples).map(([name, text]) => [
      name,
      Number((context.measureText(text).width / 1000 / text.length).toFixed(5)),
    ]),
  );
  document.fonts.delete(face);
  return widths;
}

const hashOf = (content) => createHash('sha256').update(content).digest('hex');

/** Os arquivos das fontes do app: o .woff2 que o app serve e o .woff do mesmo pacote, onde a altura é lida. */
export const appFontFiles = () => FAMILIES.flatMap(({ file, weights }) => weights.map((weight) => file(weight)));

export const hashAppFont = (file) => hashOf(readFileSync(join(appFontsDir, `${file}.woff2`)));

export const readMeasures = () => JSON.parse(readFileSync(measuresPath, 'utf8'));

const percent = (value) => `${Number((value * 100).toFixed(2))}%`;

const familyName = (app, fallback) => `Reserva ${app} ${fallback}`;

/** O SCSS das reservas, a partir das medidas, já no formato do Prettier. */
export async function render({ app: appFonts, locals } = readMeasures()) {
  const faces = [];
  const stacks = [];
  for (const { app, token, file, fallbacks } of FAMILIES) {
    for (const { name, weights } of fallbacks) {
      for (const [weight, sources] of Object.entries(weights)) {
        const target = appFonts[file(weight)];
        const [first, ...others] = sources.map((source) => locals[source].widths[token]);
        if (others.some((width) => Math.abs(width / first - 1) > 0.0001)) {
          throw new Error(`${sources.join(', ')} não têm a mesma largura: separe em famílias diferentes.`);
        }
        const adjust = target.widths[token] / first;
        faces.push(`@font-face {
  font-family: '${familyName(app, name)}';
  font-style: normal;
  font-weight: ${weight};
  src:
    ${sources.flatMap((source) => LOCALS[source].names.map((local) => `local('${local}')`)).join(',\n    ')};
  size-adjust: ${percent(adjust)};
  ascent-override: ${percent(target.ascent / adjust)};
  descent-override: ${percent(target.descent / adjust)};
  line-gap-override: ${percent(target.lineGap / adjust)};
}`);
      }
    }
    stacks.push(`$${token}: ${fallbacks.map(({ name }) => `'${familyName(app, name)}'`).join(', ')};`);
  }
  const scss = `// Gerado por scripts/font-fallbacks.mjs a partir dos arquivos das fontes. Não edite à mão (DESIGN.md, seção 5).
${stacks.join('\n')}

${faces.join('\n\n')}
`;
  return format(scss, { ...(await resolveConfig(outputPath)), parser: 'scss' });
}

async function measure(localsDirectory) {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const widthsOf = (content) =>
      page.evaluate(measureInBrowser, { base64: content.toString('base64'), samples: SAMPLES });
    const app = {};
    for (const file of appFontFiles()) {
      app[file] = {
        sha256: hashAppFont(file),
        ...readHeights(readFileSync(join(appFontsDir, `${file}.woff`))),
        widths: await widthsOf(readFileSync(join(appFontsDir, `${file}.woff2`))),
      };
    }
    if (!localsDirectory) return { app, locals: readMeasures().locals };
    const locals = {};
    for (const [key, { file }] of Object.entries(LOCALS)) {
      const content = readFileSync(join(localsDirectory, file));
      locals[key] = { file, sha256: hashOf(content), widths: await widthsOf(content) };
    }
    return { app, locals };
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [flag, directory] = process.argv.slice(2);
  if (flag === '--medir') {
    const measures = await measure(directory && resolve(directory));
    writeFileSync(measuresPath, `${JSON.stringify(measures, null, 2)}\n`);
    console.log(`Medidas em ${measuresPath}`);
  } else if (flag) {
    console.error('Uso: node scripts/font-fallbacks.mjs [--medir [pasta com os .ttf das fontes locais]]');
    process.exit(1);
  }
  writeFileSync(outputPath, await render());
  console.log(`Reservas em ${outputPath}`);
}
