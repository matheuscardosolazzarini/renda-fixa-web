// T-434 (W9, P1): o `check-contrast` cobre o texto escuro sobre o coral, que é "Sair" com o fundo preenchido. A razão
// esperada (7,39:1) é a da tabela "Contrastes" da spec da W9, e o mínimo de texto é o do WCAG 2.2 AA.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const scriptsDir = dirname(fileURLToPath(import.meta.url));

test('T-434 o check-contrast confere o texto on-accent sobre o coral, com mínimo de 4,5', () => {
  const { status, stdout } = spawnSync(process.execPath, [join(scriptsDir, 'check-contrast.mjs')], {
    encoding: 'utf8',
  });

  const line = stdout.split('\n').find((row) => /^on-accent #\w{6}\s+negative #\w{6}\s/.test(row));

  assert.equal(status, 0);
  assert.ok(line, 'o par on-accent sobre negative não está na tabela');
  assert.match(line, /\s7\.39:1\s+4\.5:1\s+ok\s+\S/, 'razão, mínimo, resultado e o que o par cobre');
  assert.match(line, /rf-button danger/);
});
