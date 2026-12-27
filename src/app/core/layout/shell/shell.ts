import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Params, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { parseReferenceDate } from '../../portfolio/reference-date';
import { firstSegment } from '../../session/route-access';
import { Session } from '../../session/session';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfNav, type NavItem } from '../../../shared/ui/rf-nav/rf-nav';
import { AccountMenu } from '../account-menu/account-menu';
import { isNotFound } from '../not-found-data';
import { PublicNav } from '../public-nav/public-nav';
import { publicLayoutOf, startsOnPublicLayout } from '../public-layout';
import { RouteFocus } from '../route-focus';
import { SessionDoor } from '../session-door';
import { SessionGate } from '../session-gate/session-gate';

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
 * recomendação; a que declara `ACCOUNT_LAYOUT_DATA` (entrar e criar conta) fica com a marca e o link para a outra tela.
 * Nas telas da conta, o conteúdo é o que a porta da sessão deixar (D-18).
 */
@Component({
  selector: 'rf-shell',
  imports: [AccountMenu, PublicNav, RfButton, RfNav, RouterLink, RouterOutlet, SessionGate],
  templateUrl: './shell.html',
  styleUrls: ['./shell.scss', './shell-header.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  protected readonly door = inject(SessionDoor);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  /**
   * A chave que recria o outlet é o próprio número. O `@for` recebe uma função, e não `track key`, porque recriar é o que
   * se quer e o rastreio por identidade faz o Angular avisar no console (NG0956).
   */
  protected readonly outletTrack = (_: number, key: number): number => key;
  // Um objeto novo a cada navegação concluída: ir de `/` para `/` (a primeira) também recalcula o cabeçalho.
  private readonly navigation = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => {
        const root = this.router.routerState.snapshot.root;
        return { url: this.router.url, layout: publicLayoutOf(root), notFound: isNotFound(root) };
      }),
    ),
    // Antes da primeira navegação terminar a rota ainda não casou: o endereço vem do navegador, e o cabeçalho já nasce
    // certo (sem pulo).
    {
      initialValue: {
        url: this.location.path() || '/',
        layout: startsOnPublicLayout(this.router.config, this.router.parseUrl(this.location.path())),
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

  /** O cabeçalho público que a rota ativa pede, ou `null`. Muda a cada navegação concluída. */
  protected readonly layout = computed(() => this.navigation().layout);

  /** A marca leva à Apresentação nas telas públicas e para quem está fora da conta. */
  protected readonly toLanding = computed(() => this.layout() !== null || this.session.status() === 'signed-out');

  /** No cabeçalho das telas de conta, o link para a outra, levando o endereço de volta. */
  protected readonly otherEntry = computed(() => {
    const url = this.router.parseUrl(this.currentUrl());
    const voltar: unknown = url.queryParams['voltar'];
    const signUp = firstSegment(url) === 'criar-conta';
    return {
      link: signUp ? '/entrar' : '/criar-conta',
      label: signUp ? 'Entrar' : 'Criar conta',
      queryParams: typeof voltar === 'string' ? { voltar } : null,
    };
  });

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
