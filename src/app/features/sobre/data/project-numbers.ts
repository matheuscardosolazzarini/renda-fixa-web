import { InjectionToken } from '@angular/core';

/**
 * Os números da Sobre o projeto, como o `scripts/project-numbers.mjs` os grava em `project-numbers.json` antes de cada
 * build, teste, lint e typecheck. `apiMutationScore` já vem no formato pt-BR ("94,48"), sem o "%". `generatedAt` é uma
 * `DateOnly` em texto (D-07).
 */
export interface ProjectNumbers {
  readonly generatedAt: string;
  readonly apiTests: number;
  readonly apiMutationScore: string;
  readonly webTests: number;
  readonly designSystemComponents: number;
}

/** Quem fornece o valor é a rota (`sobre.routes.ts`): o JSON entra no pedaço da rota, nunca no bundle inicial. */
export const PROJECT_NUMBERS = new InjectionToken<ProjectNumbers>('PROJECT_NUMBERS');
