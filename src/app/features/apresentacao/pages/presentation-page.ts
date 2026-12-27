import { Location } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { isPlainClick, SectionAnchors } from '../../../core/layout/section-anchors';
import { AMOUNTS_HIDDEN } from '../../../shared/format/amounts-hidden';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { PresentationBenefits } from '../components/presentation-benefits';
import { PresentationCompare } from '../components/presentation-compare';
import { ExampleValues, PresentationExample } from '../components/presentation-example';
import { PresentationQuestions } from '../components/presentation-questions';
import { PresentationSteps } from '../components/presentation-steps';

/**
 * O exemplo da Apresentação. Valores fixos da spec da W5, com dados fictícios: são texto, nenhuma conta (D-07). O "ficou
 * para você" é o rendimento do artboard (R$ 1.320,45) já sem o imposto, escrito como a API o devolveria.
 */
const EXAMPLE: ExampleValues = {
  statement: 16320.45,
  invested: 15000,
  netYield: 1089.37,
  tax: 231.08,
  iof: 0,
  received: 16089.37,
};

/**
 * A Apresentação (`/`): o que o app faz e como ajuda. Não chama a API. Os links da página rolam até a seção e levam o
 * foco a ela (`SectionAnchors`); aberta direto em `/#como` ou `/#duvidas`, rola até a seção logo depois da primeira
 * renderização (o roteador não rola por fragmento neste app). O movimento de entrada das seções é só CSS e só com movimento permitido (CA-26).
 */
@Component({
  selector: 'rf-presentation-page',
  imports: [
    PresentationBenefits,
    PresentationCompare,
    PresentationExample,
    PresentationQuestions,
    PresentationSteps,
    RfButton,
    RouterLink,
  ],
  // Os exemplos são inventados: "Esconder valores" não os alcança (decisão 6 da W9).
  providers: [{ provide: AMOUNTS_HIDDEN, useValue: signal(false).asReadonly() }],
  templateUrl: './presentation-page.html',
  styleUrl: './presentation-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PresentationPage {
  private readonly anchors = inject(SectionAnchors);
  private readonly location = inject(Location);
  private readonly route = inject(ActivatedRoute);

  protected readonly example = EXAMPLE;

  constructor() {
    // As seções só existem no DOM depois da primeira renderização. Fragmento que não é de uma seção não faz nada.
    afterNextRender(() => {
      const { fragment } = this.route.snapshot;
      if (fragment) {
        this.anchors.go(fragment);
      }
    });
  }

  // Com `<base href="/">` um `href="#como"` resolveria para a raiz do app: o href é o caminho da rota mais o fragmento,
  // para "abrir em nova aba" levar à página. No clique a rolagem é local, sem mexer na URL.
  protected sectionHref(id: string): string {
    return `${this.location.prepareExternalUrl('/')}#${id}`;
  }

  protected goToSection(event: MouseEvent, id: string): void {
    if (!isPlainClick(event)) {
      return;
    }
    event.preventDefault();
    this.anchors.go(id);
  }
}
