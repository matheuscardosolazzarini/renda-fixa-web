import { LOCALE_ID } from '@angular/core';
import { provideRouter, withDisabledInitialNavigation } from '@angular/router';
import { applicationConfig, type Preview } from '@storybook/angular';

// O @angular/core 22.2.6 lê o global `ngServerMode` sem `typeof`. O esbuild do app o define como `false`, mas o
// builder webpack do Storybook 10.6.7 não. Mesmo valor do build do app. Revisitar ao atualizar o Storybook.
(globalThis as Record<string, unknown>)['ngServerMode'] = false;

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
