import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { RfNav, type NavItem } from '../../../shared/ui/rf-nav/rf-nav';

/** Os quatro destinos principais, na ordem do canvas. */
const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Início', link: '/inicio', icon: 'home' },
  { label: 'Meus investimentos', shortLabel: 'Investimentos', link: '/investimentos', icon: 'list' },
  { label: 'Depósitos', link: '/depositos', icon: 'plus' },
  { label: 'CDI e inflação', link: '/cdi-e-inflacao', icon: 'chart' },
];

/** Moldura do app: link para pular ao conteúdo, cabeçalho com a marca e a navegação, conteúdo e rodapé. */
@Component({
  selector: 'rf-shell',
  imports: [RfNav, RouterLink, RouterOutlet],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  protected readonly navItems = NAV_ITEMS;

  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );

  // Com `<base href="/">` um `href="#conteudo"` resolveria para a raiz do app. Fora do clique (botão do meio, "abrir em
  // nova aba") o link precisa levar à rota atual: o `href` é o caminho da rota mais o fragmento.
  protected readonly skipHref = computed(
    () => `${this.location.prepareExternalUrl(this.currentUrl().split('#')[0])}#conteudo`,
  );

  // No clique o foco vai por script, sem mexer na URL nem no histórico.
  protected skipToContent(event: Event, main: HTMLElement): void {
    event.preventDefault();
    main.focus();
  }
}
