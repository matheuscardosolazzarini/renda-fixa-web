import { InjectionToken, Signal, signal } from '@angular/core';

/** O que fica no lugar de "R$ 1.234,56" quando os valores estão escondidos: sempre quatro pontos, sem dizer o tamanho dele. */
export const HIDDEN_AMOUNT = '••••';
/** O que o leitor de tela ouve no lugar do valor. */
export const HIDDEN_AMOUNT_SPOKEN = 'valor escondido';

/**
 * "Esconder valores" está ligado (UI-19). Só quem desenha um valor em reais lê este sinal, para nenhuma tela decidir por
 * conta própria. O app o liga à preferência em `core/preferences`, que `shared` não pode importar (D-03); sem isso, como no
 * Storybook, nada fica escondido.
 */
export const AMOUNTS_HIDDEN = new InjectionToken<Signal<boolean>>('AMOUNTS_HIDDEN', {
  providedIn: 'root',
  factory: () => signal(false).asReadonly(),
});
