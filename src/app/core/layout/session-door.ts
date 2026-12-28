import { Location } from '@angular/common';
import type { LiveAnnouncer } from '@angular/cdk/a11y';
import { computed, effect, inject, Injectable, Injector, linkedSignal, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import {
  ActivatedRouteSnapshot,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  NavigationStart,
  Router,
  type Event,
} from '@angular/router';
import { AccountSwitch } from '../session/account-switch';
import { EntryDestination } from '../session/entry-destination';
import { PageRestore } from '../session/page-restore';
import { accessOfRoute, accessOfUrl, isRootUrl, RouteAccess } from '../session/route-access';
import { Session, SessionEnd, SessionStatus } from '../session/session';
import { RouteFocus } from './route-focus';
import { type SavedWrite, WholeLoad } from './whole-load';

/** `waiting`: conferindo a sessão; `unavailable`: não deu para conferir. */
export type GateMode = 'waiting' | 'unavailable';

/** Para onde a porta ainda tem de levar a aba, depois do fim de uma sessão. */
type Leaving = { to: 'entrar'; returnUrl: string | null; replaceUrl: boolean } | { to: 'inicio' };

/** Antes disso, nada: a resposta costuma chegar, e um esqueleto só piscaria. */
const SKELETON_DELAY_MS = 300;
/** Tempo mínimo do "Só um momento…" num "Tentar de novo" que falha na hora: o aviso sai e volta, e é lido de novo. */
const RETRY_FEEDBACK_MS = 600;
const NEUTRAL_TITLE = 'Rende';

function deepestTitle(root: ActivatedRouteSnapshot): string {
  let title = NEUTRAL_TITLE;
  for (let route: ActivatedRouteSnapshot | null = root; route; route = route.firstChild) {
    title = route.title ?? title;
  }
  return title;
}

/**
 * A porta das telas da conta (D-18). Diz ao shell se o `<router-outlet>` existe, com que chave, e o que aparece no lugar
 * dele; e leva a aba embora quando a sessão acaba ou a conta troca. Nas telas públicas nada muda.
 */
@Injectable({ providedIn: 'root' })
export class SessionDoor {
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly restore = inject(PageRestore);
  private readonly destination = inject(EntryDestination);
  private readonly accountSwitch = inject(AccountSwitch);
  private readonly injector = inject(Injector);
  private readonly title = inject(Title);
  private readonly routeFocus = inject(RouteFocus);
  private readonly location = inject(Location);
  private readonly whole = inject(WholeLoad);

  private readonly current = signal<{ access: RouteAccess; url: string }>({ access: 'public', url: '/' });
  /** O acesso da navegação em curso. */
  private readonly pending = signal<RouteAccess | null>(null);
  private readonly leaving = signal<Leaving | null>(null);
  private readonly retryingState = signal(false);
  private readonly key = signal(0);
  private readonly slowState = signal(false);
  private returnFocus = false;
  /** Este documento é o que o app pediu por inteiro, e nenhuma navegação dele deu certo ainda. */
  private recovering = this.whole.requested;
  /** A porta já pediu o endereço por inteiro: não navega mais. */
  private halted = false;
  /** O endereço que não abriu nem carregado por inteiro. */
  private readonly stuck = signal<string | null>(null);
  /** Carregado numa tela de entrada ou dentro de uma conta: antes disso não há o que apagar da região de anúncios. */
  private announcer: Promise<void> | null = null;
  private loadedAnnouncer: LiveAnnouncer | null = null;

  /** A rota na tela é da conta: o conteúdo dela pode ser escondido. */
  readonly accountRoute = computed(() => this.current().access === 'account');
  /** Só muda quando uma sessão acaba numa tela da conta: recria a página, e nunca uma pública. */
  readonly outletKey = this.key.asReadonly();
  readonly retrying = this.retryingState.asReadonly();
  /** Já dá para mostrar o esqueleto. */
  readonly slow = this.slowState.asReadonly();

  /**
   * O que a API gravou antes de o endereço falhar também neste documento: entra no lugar do aviso de sempre. É da conta:
   * na página que volta do histórico, só depois de a sessão ser conferida.
   */
  readonly savedWrite = computed<SavedWrite | null>(() => {
    const stuck = this.stuck();
    if (stuck === null || this.restore.state() !== 'shown') return null;
    return this.whole.savedAt(stuck, this.session.user()?.id ?? null);
  });

  readonly gate = computed<GateMode | null>(() => {
    const status = this.session.status();
    const restore = this.restore.state();
    if (this.stuck() !== null) {
      // O pedaço pode falhar antes de a sessão responder: ainda não se sabe o que dizer.
      const checking = status === 'resuming' || restore === 'checking';
      return checking && !this.retryingState() ? 'waiting' : 'unavailable';
    }
    const { access } = this.current();
    const retrying = this.retryingState();
    // Numa tela da conta, a entrada ainda está chegando: a espera, para a área principal não ficar vazia.
    if (status === 'signed-out') return access === 'account' ? 'waiting' : null;
    if (status === 'active') {
      if (access !== 'account' || restore === 'shown') return null;
      return restore === 'failed' || retrying ? 'unavailable' : 'waiting';
    }
    if (access !== 'public') return status === 'unavailable' || retrying ? 'unavailable' : 'waiting';
    const pending = this.pending();
    return status === 'resuming' && pending !== null && pending !== 'public' ? 'waiting' : null;
  });

  /** O esqueleto toma o lugar da tela pública de onde a pessoa veio, sem destruí-la. */
  readonly replacesPage = computed(
    () => this.gate() === 'waiting' && this.slow() && this.current().access === 'public',
  );

  readonly outletShown = linkedSignal<{ access: RouteAccess; status: SessionStatus; switching: boolean }, boolean>({
    source: () => ({
      access: this.current().access,
      status: this.session.status(),
      switching: this.leaving()?.to === 'inicio',
    }),
    computation: ({ access, status, switching }, previous) => {
      if (access === 'public') return true;
      if (access === 'account') return status === 'active' && !switching;
      // Quem acabou de entrar pelo formulário o mantém até a navegação; quem já chegou dentro não o vê.
      return status === 'signed-out' || (status === 'active' && previous?.value === true);
    },
  });

  constructor() {
    // Quem entra não encontra o que foi dito na entrada, sobre a sessão que passou (UI-16). Roda antes de a tela nova ser
    // desenhada, e por isso não apaga o que ela anunciar. Uma renovação da mesma conta não passa por aqui.
    const inAccount = computed(() => this.session.user() !== null);
    effect(() => {
      if (inAccount()) this.clearAnnouncements();
    });
    const initial = this.router.parseUrl(this.location.path());
    this.current.set({ access: accessOfUrl(this.router.config, initial), url: this.router.serializeUrl(initial) });
    this.resumeUnlessRoot(initial.toString());
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      this.onRouterEvent(event);
    });
    this.session.ended.pipe(takeUntilDestroyed()).subscribe((end) => {
      this.onSessionEnd(end);
    });

    effect(() => {
      if (this.session.status() === 'active' || this.current().access === 'guest') this.loadAnnouncer();
    });
    effect(() => {
      const status = this.session.status();
      const current = this.current();
      const leaving = this.leaving();
      if (this.pending() !== null) return;
      untracked(() => {
        this.moveOn(status, current, leaving);
      });
    });
    effect((onCleanup) => {
      if (this.gate() !== 'waiting') {
        this.slowState.set(false);
        return;
      }
      const timer = setTimeout(() => {
        this.slowState.set(true);
      }, SKELETON_DELAY_MS);
      onCleanup(() => {
        clearTimeout(timer);
      });
    });
    // O outlet que volta sem navegação não passa pelo `RouteFocus`: a porta leva o foco ao `<h1>`.
    effect(() => {
      const gate = this.gate();
      const shown = this.outletShown();
      if (gate === 'unavailable') {
        this.returnFocus = true;
      } else if (gate === null && shown && this.pending() === null && this.returnFocus) {
        this.returnFocus = false;
        untracked(() => {
          this.routeFocus.focusAfterReturn();
        });
      }
    });
  }

  /** "Tentar de novo": confere outra vez, ou carrega de novo o endereço que não abriu. */
  async retry(): Promise<void> {
    if (this.retryingState()) return;
    this.retryingState.set(true);
    const stuck = this.stuck();
    if (stuck !== null) {
      this.whole.load(stuck, true);
      return;
    }
    const outcome = await (this.restore.state() === 'failed' ? this.restore.confirm() : this.session.renew());
    if (outcome === 'failed') {
      await new Promise((resolve) => setTimeout(resolve, RETRY_FEEDBACK_MS));
    }
    this.retryingState.set(false);
  }

  private loadAnnouncer(): void {
    this.announcer ??= import('../session/announcer').then(
      ({ LiveAnnouncer }) => {
        this.loadedAnnouncer = this.injector.get(LiveAnnouncer);
      },
      () => {
        // O pedaço não veio: a próxima tela tenta de novo.
        this.announcer = null;
      },
    );
  }

  /** Cancela o anúncio que ainda estava por sair e apaga o que ficou na região. */
  private clearAnnouncements(): void {
    void this.loadedAnnouncer?.announce('');
  }

  private resumeUnlessRoot(url: string): void {
    if (!isRootUrl(this.router.parseUrl(url))) {
      void this.session.resume();
    }
  }

  private onRouterEvent(event: Event): void {
    if (event instanceof NavigationStart) {
      this.resumeUnlessRoot(event.url);
      this.pending.set(accessOfUrl(this.router.config, this.router.parseUrl(event.url)));
    } else if (event instanceof NavigationEnd) {
      this.recovering = false;
      this.whole.opened();
      this.halted = false;
      this.stuck.set(null);
      const access = accessOfRoute(this.router.routerState.snapshot.root);
      this.current.set({ access, url: this.router.url });
      this.pending.set(null);
      this.finishSwitch(access);
    } else if (event instanceof NavigationSkipped) {
      this.pending.set(null);
      this.finishSwitch(this.current().access);
    } else if (event instanceof NavigationCancel) {
      this.pending.set(null);
    } else if (event instanceof NavigationError) {
      this.pending.set(null);
      if (this.recovering) this.giveUp(event.url);
    }
  }

  /** A troca de conta termina ao chegar ao destino; numa tela pública não há o que levar. */
  private finishSwitch(access: RouteAccess): void {
    if (this.leaving()?.to === 'inicio' && (access !== 'account' || this.session.status() === 'active')) {
      this.leaving.set(null);
    }
  }

  /** Roda antes de qualquer componente sair da tela. */
  private onSessionEnd(end: SessionEnd): void {
    this.clearAnnouncements();
    const onAccountRoute = this.current().access === 'account';
    if (onAccountRoute) {
      this.key.update((key) => key + 1);
      // O título de um investimento é dado da conta.
      this.title.setTitle(deepestTitle(this.router.routerState.snapshot.root));
    }
    this.accountSwitch.forget();
    this.whole.forget();
    // Parada num endereço que não abriu, a porta volta a andar. Se a entrada também falhar, ela para outra vez.
    this.stuck.set(null);
    this.halted = false;

    if (end.reason === 'signed-out' && !end.elsewhere) {
      this.leaving.set({ to: 'entrar', returnUrl: null, replaceUrl: onAccountRoute });
    } else if (!onAccountRoute) {
      this.leaving.set(null);
    } else if (end.reason === 'switched') {
      this.accountSwitch.expect();
      this.returnFocus = true;
      this.leaving.set({ to: 'inicio' });
    } else {
      const returnUrl = end.reason === 'lost' ? this.current().url : null;
      this.leaving.set({ to: 'entrar', returnUrl, replaceUrl: true });
    }
  }

  private moveOn(status: SessionStatus, current: { access: RouteAccess; url: string }, leaving: Leaving | null): void {
    if (this.halted) return;
    if (leaving?.to === 'entrar') {
      this.leaving.set(null);
      this.goToSignIn(leaving.returnUrl, leaving.replaceUrl);
    } else if (leaving?.to === 'inicio') {
      if (status === 'active') {
        this.go('/inicio', true);
      } else if (status === 'signed-out') {
        // A conta nova também já saiu: o endereço era da anterior.
        this.leaving.set({ to: 'entrar', returnUrl: null, replaceUrl: true });
      }
    } else if (status === 'signed-out' && current.access === 'account') {
      this.goToSignIn(current.url, true);
    } else if (status === 'active' && current.access === 'guest') {
      this.go(this.destination.after(current.url), true);
    }
  }

  private goToSignIn(returnUrl: string | null, replaceUrl: boolean): void {
    const tree = this.router.createUrlTree(['/entrar'], {
      // Só agora, depois de todos os assinantes do fim: o formulário pode ter trocado o endereço de volta.
      queryParams: returnUrl === null ? {} : { voltar: this.destination.returnTo(returnUrl) },
    });
    this.go(this.router.serializeUrl(tree), replaceUrl);
  }

  /**
   * Toda navegação da porta. Se o pedaço da tela não vier (a imagem do front mudou no ar), o endereço é carregado por
   * inteiro, uma vez: vem o `index.html` novo, e o cookie mantém a sessão.
   */
  private go(url: string, replaceUrl: boolean): void {
    void this.router.navigateByUrl(url, { replaceUrl }).catch(() => {
      if (this.halted) return;
      this.halted = true;
      // Um formulário interrompido, que só existe na memória, se perde nesta carga: é inevitável.
      this.whole.load(url, replaceUrl);
    });
  }

  /** Falhou também no documento novo: para no aviso, sem navegar nem carregar sozinha outra vez. */
  private giveUp(failed: string): void {
    this.halted = true;
    // Um link que também não abriu não tira da tela o aviso do que foi gravado.
    const url = this.savedWrite()?.url ?? failed;
    this.stuck.set(url);
    // O roteador pôs no endereço o da última tela que abriu: volta o que falhou, com a marca, para o F5.
    this.whole.mark(url);
  }
}
