import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { HOME_LINK_LABEL } from '../navigation-texts';

/**
 * A página de rota desconhecida (`**`, P10). Não redireciona: a URL que a pessoa digitou fica na barra. O `<h1>` é o
 * primeiro conteúdo de `<main>`, e o `RouteFocus` leva o foco a ele na troca de rota.
 */
@Component({
  selector: 'rf-not-found-page',
  imports: [RfButton, RouterLink],
  templateUrl: './not-found-page.html',
  styleUrl: './not-found-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundPage {
  protected readonly homeLinkLabel = HOME_LINK_LABEL;
}
