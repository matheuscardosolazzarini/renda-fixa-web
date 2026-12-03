import { defineConfig } from 'vitest/config';

const MINIMUM = { statements: 80, branches: 80, functions: 80, lines: 80 };

/**
 * Configuração do Vitest lida pelo builder do Angular (`runnerConfig` em `angular.json`). Existe só para o limite de
 * cobertura por pasta, que o `coverageThresholds` do builder não aceita (chaves de glob), e para os prazos abaixo. O resto
 * vem do builder.
 *
 * Prazos: num teste normal nada passa de 1 s com a máquina livre. 15 s dão uma folga de 15 vezes para o teste não estourar
 * só porque outra compilação ocupa a CPU, e um teste preso de verdade continua falhando. É complemento: a causa da
 * lentidão do primeiro teste de cada arquivo está tratada no esquenta (`src/app/shared/testing/vitest-setup.ts`).
 */
export default defineConfig({
  test: {
    testTimeout: 15_000,
    hookTimeout: 30_000,
    coverage: {
      thresholds: {
        'src/app/core/**/*.ts': MINIMUM,
        'src/app/shared/**/*.ts': MINIMUM,
        'src/app/features/**/data/**/*.ts': MINIMUM,
      },
    },
  },
});
