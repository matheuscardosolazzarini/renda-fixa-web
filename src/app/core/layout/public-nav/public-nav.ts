import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { isPlainClick, SectionAnchors } from '../section-anchors';

/**
 * A navegação do cabeçalho da Apresentação, no lugar das abas do app: os links para as seções da página e "Abrir o
 * Rende". Com a fonte em 200% e 360px a linha quebra, e os links e o botão descem sem rolagem de lado.
 */
@Component({
  selector: 'rf-public-nav',
  imports: [RfButton, RouterLink],
  templateUrl: './public-nav.html',
  styleUrl: './public-nav.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-public-nav' },
})
export class PublicNav {
  private readonly anchors = inject(SectionAnchors);
  private readonly location = inject(Location);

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
