import { EnvironmentProviders, inject, makeEnvironmentProviders, provideEnvironmentInitializer } from '@angular/core';
import { AMOUNTS_HIDDEN } from '../../shared/format/amounts-hidden';
import { HiddenAmounts } from './hidden-amounts';

/**
 * Liga os componentes que desenham dinheiro à preferência "Esconder valores", e a lê já no início do app: uma aba aberta na
 * Apresentação precisa saber que os valores estavam escondidos antes de outra aba apagar a escolha.
 */
export function provideHiddenAmounts(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: AMOUNTS_HIDDEN, useFactory: () => inject(HiddenAmounts).hidden },
    provideEnvironmentInitializer(() => {
      inject(HiddenAmounts);
    }),
  ]);
}
