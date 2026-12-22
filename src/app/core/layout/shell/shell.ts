import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Params, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { parseReferenceDate } from '../../portfolio/reference-date';
import { RfNav, type NavItem } from '../../../shared/ui/rf-nav/rf-nav';
import { isNotFound } from '../not-found-data';
import { PublicNav } from '../public-nav/public-nav';
import { startsOnPublicLayout, usesPublicLayout } from '../public-layout';
import { RouteFocus } from '../route-focus';

/** Os quatro destinos principais, na ordem do canvas. */
const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Início', link: '/inicio', icon: 'home' },
  { label: 'Meus investimentos', shortLabel: 'Investimentos', link: '/investimentos', icon: 'list' },
  { label: 'Depósitos', link: '/depositos', icon: 'plus' },
  { label: 'CDI e inflação', link: '/cdi-e-inflacao', icon: 'chart' },
];

/** Os destinos que levam a data escolhida (UI-08): a Início e Meus investimentos. Depósitos e CDI e inflação não. */
const DATE_AWARE_LINKS: ReadonlySet<string> = new Set(['/inicio', '/investimentos']);

/**
 * Moldura do app: link para pular ao conteúdo, cabeçalho com a marca e a navegação, conteúdo e rodapé. A rota que declara
 * `PUBLIC_LAYOUT_DATA` (a Apresentação) troca as abas pelos links da página e "Abrir o Rende", e o rodapé ganha a frase de
 * recomendação.
 */
@Component({
  selector: 'rf-shell',
  imports: [PublicNav, RfNav, RouterLink, RouterOutlet],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  // Um objeto novo a cada navegação concluída: ir de `/` para `/` (a primeira) também recalcula o cabeçalho.
  private readonly navigation = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => {
        const root = this.router.routerState.snapshot.root;
        return { url: this.router.url, publicLayout: usesPublicLayout(root), notFound: isNotFound(root) };
      }),
    ),
    // Antes da primeira navegação terminar a rota ainda não casou: a raiz já nasce com o cabeçalho certo (sem pulo).
    {
      initialValue: {
        url: this.router.url,
        publicLayout: startsOnPublicLayout(this.router.config, this.router.parseUrl(this.location.path())),
        notFound: false,
      },
    },
  );

  private readonly currentUrl = computed(() => this.navigation().url);

  /**
   * O `?data=` da URL atual (UI-08), lido pelo Router e não pelo store: o shell não puxa o SignalStore para o bundle
   * inicial nem depende de a Início ter carregado. Valor fora do formato `aaaa-mm-dd` vale como sem data.
   */
  protected readonly dateQuery = computed<Params | null>(() => {
    const raw: unknown = this.router.parseUrl(this.currentUrl()).queryParams['data'];
    const date = parseReferenceDate(typeof raw === 'string' ? raw : undefined);
    return date === null ? null : { data: date };
  });

  /** A rota ativa pede o cabeçalho e o rodapé públicos (a Apresentação). Muda a cada navegação concluída. */
  protected readonly publicLayout = computed(() => this.navigation().publicLayout);

  /** A URL não casou com nenhuma página: nenhuma aba é a atual (QA-W5-B09). */
  protected readonly notFound = computed(() => this.navigation().notFound);

  protected readonly navItems = computed<readonly NavItem[]>(() => {
    const queryParams = this.dateQuery();
    return NAV_ITEMS.map((item) =>
      queryParams !== null && DATE_AWARE_LINKS.has(item.link) ? { ...item, queryParams } : item,
    );
  });

  // Com `<base href="/">` um `href="#conteudo"` resolveria para a raiz do app. Fora do clique (botão do meio, "abrir em
  // nova aba") o link precisa levar à rota atual: o `href` é o caminho da rota mais o fragmento.
  protected readonly skipHref = computed(
    () => `${this.location.prepareExternalUrl(this.currentUrl().split('#')[0])}#conteudo`,
  );

  constructor() {
    // R2: a cada troca de rota o foco vai ao <h1> da página nova.
    inject(RouteFocus).start();
  }

  // No clique o foco vai por script, sem mexer na URL nem no histórico.
  protected skipToContent(event: Event, main: HTMLElement): void {
    event.preventDefault();
    main.focus();
  }
}
