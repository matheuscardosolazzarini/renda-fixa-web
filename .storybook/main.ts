import type { StorybookConfig } from '@storybook/angular';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.ts'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],
  framework: '@storybook/angular',
  // O ícone do app (public/favicon.svg), servido na raiz do Storybook e declarado em preview-head.html.
  staticDirs: ['../public'],
  core: { disableTelemetry: true },
  webpackFinal: (config) => {
    // O bundle do Storybook carrega o axe-core e o compilador do Angular, de propósito grandes. As dicas de
    // tamanho do webpack não valem para ele; o orçamento que vale é o do app (build:budget).
    config.performance = { hints: false };
    return config;
  },
};

export default config;
