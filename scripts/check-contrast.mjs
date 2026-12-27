// Confere o contraste (WCAG 2.2) dos tokens semânticos. Resolve cada --color-* até o hexadecimal da paleta,
// imprime a tabela e falha se algum par ficar abaixo do mínimo. Uso: npm run check:contrast
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tokensDir = join(root, 'src', 'styles', 'tokens');

// Pares do P2: [primeiro plano, fundos, mínimo]. Texto exige 4,5:1; limite de componente e gráfico, 3:1.
// `covers` diz, por fundo, que componente o par cobre (aparece na saída, sem repetir a conta).
const TEXT = 4.5;
const COMPONENT = 3;
const PAIRS = [
  { fg: 'text', on: ['bg', 'surface', 'surface-hover', 'track', 'danger-bg'], min: TEXT },
  { fg: 'text-muted', on: ['bg', 'surface', 'surface-hover', 'track', 'danger-bg'], min: TEXT },
  { fg: 'accent', on: ['bg', 'surface', 'surface-hover', 'danger-bg'], min: TEXT },
  { fg: 'accent-hover', on: ['bg', 'surface'], min: TEXT },
  { fg: 'positive', on: ['bg', 'surface'], min: TEXT },
  { fg: 'negative', on: ['bg', 'surface', 'danger-bg'], min: TEXT },
  {
    fg: 'on-accent',
    on: ['accent', 'accent-hover', 'negative'],
    min: TEXT,
    covers: { negative: '"Sair" (rf-button danger) com o fundo coral: hover, foco e pressionado' },
  },
  {
    fg: 'border-field',
    on: ['bg', 'surface'],
    min: COMPONENT,
    covers: {
      bg: 'borda do rf-choice (pílula desligada) e do rf-field',
      surface: 'borda do rf-choice (cartão) e do rf-field',
    },
  },
  { fg: 'negative', on: ['surface'], min: COMPONENT }, // borda do campo com erro
  { fg: 'focus', on: ['bg', 'surface'], min: COMPONENT },
  { fg: 'chart-invested', on: ['track'], min: COMPONENT },
  { fg: 'chart-yield', on: ['track'], min: COMPONENT },
  { fg: 'chart-tax', on: ['track'], min: COMPONENT },
];

function readTokens() {
  const tokens = new Map();
  for (const file of ['_primitives.scss', '_semantic.scss']) {
    const source = readFileSync(join(tokensDir, file), 'utf8').replace(/\/\/.*$/gm, '');
    for (const match of source.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      tokens.set(match[1], match[2].trim());
    }
  }
  return tokens;
}

function resolveHex(tokens, name, trail = []) {
  if (trail.includes(name)) {
    throw new Error(`Referência circular: ${[...trail, name].join(' -> ')}`);
  }
  const value = tokens.get(name);
  if (value === undefined) {
    throw new Error(`Token ${name} não existe em src/styles/tokens.`);
  }
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  if (reference) {
    return resolveHex(tokens, reference[1], [...trail, name]);
  }
  if (!/^#[0-9a-f]{6}$/i.test(value)) {
    throw new Error(`Token ${name} não resolve para um hexadecimal de 6 dígitos: ${value}`);
  }
  return value;
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(hexA, hexB) {
  const [lighter, darker] = [luminance(hexA), luminance(hexB)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

const tokens = readTokens();
const rows = [];
for (const { fg, on, min, covers } of PAIRS) {
  for (const background of on) {
    const foregroundHex = resolveHex(tokens, `--color-${fg}`);
    const backgroundHex = resolveHex(tokens, `--color-${background}`);
    const ratio = contrast(foregroundHex, backgroundHex);
    rows.push({
      fg,
      background,
      foregroundHex,
      backgroundHex,
      ratio,
      min,
      ok: ratio >= min,
      covers: covers?.[background],
    });
  }
}

const pad = (text, width) => String(text).padEnd(width);
console.log(
  `${pad('Primeiro plano', 28)}${pad('Fundo', 28)}${pad('Razão', 10)}${pad('Mínimo', 9)}${pad('Resultado', 11)}Cobre`,
);
for (const row of rows) {
  console.log(
    `${pad(`${row.fg} ${row.foregroundHex}`, 28)}${pad(`${row.background} ${row.backgroundHex}`, 28)}` +
      `${pad(`${row.ratio.toFixed(2)}:1`, 10)}${pad(`${row.min}:1`, 9)}${pad(row.ok ? 'ok' : 'FALHOU', 11)}${row.covers ?? ''}`.trimEnd(),
  );
}

const failures = rows.filter((row) => !row.ok);
if (failures.length > 0) {
  console.error(`\n${failures.length} par(es) abaixo do mínimo de contraste.`);
  process.exit(1);
}
console.log(`\n${rows.length} pares conferidos, todos dentro do mínimo.`);
