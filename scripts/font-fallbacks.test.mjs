import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { appFontFiles, hashAppFont, outputPath, readMeasures, render } from './font-fallbacks.mjs';

const HOW = 'rode "node scripts/font-fallbacks.mjs --medir" (DESIGN.md, seção 5)';

test('as medidas guardadas são das fontes instaladas: uma versão nova da fonte pede medir de novo', () => {
  // Arrange
  const { app } = readMeasures();

  // Act / Assert
  assert.deepEqual(Object.keys(app), appFontFiles());
  for (const file of appFontFiles()) {
    assert.equal(app[file].sha256, hashAppFont(file), `${file} mudou: ${HOW}`);
  }
});

test('toda fonte que o app carrega tem reserva, no app e no Storybook', () => {
  // Arrange
  const angular = readFileSync(new URL('../angular.json', import.meta.url), 'utf8');

  // Act
  const loaded = [...angular.matchAll(/"@fontsource\/([\w-]+)\/latin-(\d+)\.css"/g)].map(
    ([, family, weight]) => `${family}/files/${family}-latin-${weight}-normal`,
  );

  // Assert
  assert.deepEqual([...new Set(loaded)].sort(), appFontFiles().sort());
});

test('o SCSS das reservas é o que o script gera', async () => {
  assert.equal(readFileSync(outputPath, 'utf8'), await render(), HOW);
});

test('fontes locais com larguras diferentes não dividem a mesma reserva', async () => {
  // Arrange
  const measures = readMeasures();
  measures.locals.liberationSans.widths.heading *= 1.01;

  // Act / Assert
  await assert.rejects(render(measures), /arial, liberationSans não têm a mesma largura/);
});
