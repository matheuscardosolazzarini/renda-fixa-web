// A regra `rende/hover-in-media` com a configuração do repositório: o que ela reprova e o que aceita. Roda com `node --test`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import stylelint from 'stylelint';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RULE = 'rende/hover-in-media';

/** As linhas em que a regra reprova o SCSS, com o `.stylelintrc.json` de verdade. */
async function rejectedLines(code) {
  const config = JSON.parse(readFileSync(join(ROOT, '.stylelintrc.json'), 'utf8'));
  const { results } = await stylelint.lint({
    code,
    codeFilename: join(ROOT, 'src/teste.scss'),
    config,
    configBasedir: ROOT,
  });
  assert.deepEqual(results[0].parseErrors, []);
  return results[0].warnings.filter(({ rule }) => rule === RULE).map(({ line }) => line);
}

describe(RULE, () => {
  for (const [name, code] of [
    ['solto', '.rf-a:hover { inset: 0; }'],
    ['aninhado', '.rf-a {\n&:hover:not(:disabled) { inset: 0; } }'],
    ['no :host', ':host(.rf-a:hover) { inset: 0; }'],
    ['numa lista com outro estado', '.rf-a { &:focus-visible, &:hover { inset: 0; } }'],
    ['noutra media query', '@media (width > 10rem) { .rf-a:hover { inset: 0; } }'],
    ['no contrário dela', '@media not (hover: hover) { .rf-a:hover { inset: 0; } }'],
    ['com uma alternativa sem hover', '@media (hover: hover), (width > 10rem) { .rf-a:hover { inset: 0; } }'],
    [
      'com any-hover, que vale também no toque com um mouse por perto',
      '@media (any-hover: hover) { .rf-a:hover { inset: 0; } }',
    ],
  ]) {
    it(`reprova o :hover ${name}`, async () => {
      assert.equal((await rejectedLines(code)).length, 1);
    });
  }

  for (const [name, code] of [
    ['dentro da media query', '@media (hover: hover) { .rf-a:hover { inset: 0; } }'],
    ['com ela aninhada na regra', '.rf-a { @media (hover: hover) { &:hover { inset: 0; } } }'],
    ['com ela e outra condição', '@media (hover: hover) and (width > 10rem) { .rf-a { &:hover { inset: 0; } } }'],
    ['sem :hover nenhum', '.rf-hover { &:focus-visible { inset: 0; } }'],
  ]) {
    it(`aceita ${name}`, async () => {
      assert.deepEqual(await rejectedLines(code), []);
    });
  }
});
