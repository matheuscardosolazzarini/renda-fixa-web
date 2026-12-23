import { LOCALE_ID } from '@angular/core';
import { provideRouter, withDisabledInitialNavigation } from '@angular/router';
import { applicationConfig, type Preview } from '@storybook/angular';

const preview: Preview = {
  decorators: [
    applicationConfig({
      providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }, provideRouter([], withDisabledInitialNavigation())],
    }),
  ],
  initialGlobals: {
    backgrounds: { value: 'app' },
  },
  parameters: {
    layout: 'centered',
    backgrounds: {
      options: {
        app: { name: 'Fundo do app', value: 'var(--color-bg)' },
      },
    },
    a11y: { test: 'error' },
  },
};

export default preview;
