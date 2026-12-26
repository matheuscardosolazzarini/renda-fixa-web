import { DOCUMENT } from '@angular/common';
import { afterNextRender, DestroyRef, inject, Injectable, Injector, isDevMode } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, type Event } from '@angular/router';

/** O que o foco precisa saber da View Transition da navegação: quando a tela nova entrou no DOM. */
interface TrackedTransition {
  readonly updateCallbackDone: Promise<unknown>;
}

/** Só o caminho da URL: a query string e o fragmento não contam como "outra página". */
function pathOf(url: string): string {
  return url.split(/[?#]/, 1)[0] ?? url;
}

/**
 * R2: depois da troca de rota, leva o foco ao `<h1>` da página nova, para quem usa teclado ou leitor de tela saber onde
 * está. Não roda no carregamento inicial, nem quando só a query string ou o fragmento mudam (data na URL). O `<h1>`
 * existe desde o primeiro render das páginas, então não depende da resposta da API. Não usa `LiveAnnouncer`: o foco
 * no título já faz o leitor de tela dizer a página, e anunciar também leria o título duas vezes.
 */
@Injectable({ providedIn: 'root' })
export class RouteFocus {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  private started = false;
  private previousPath: string | null = null;
  private transition: TrackedTransition | null = null;
  /** A porta da sessão ainda não tinha desenhado o `<h1>` quando o foco chegou. */
  private missed = false;

  /** Começa a ouvir a navegação. Chamado pelo shell; chamar de novo não faz nada. */
  start(): void {
    if (this.started) {
      return;
    }
    this.started = true;
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      this.onRouterEvent(event);
    });
  }

  /** Guarda a View Transition da navegação em curso; o foco espera por ela. */
  trackTransition(transition: TrackedTransition): void {
    this.transition = transition;
  }

  /** A tela voltou sem navegação (a porta da sessão): o foco vai ao `<h1>` dela. */
  focusAfterReturn(): void {
    this.focusHeadingWhenReady(null);
  }

  /** O `<h1>` que faltava chegou: o foco da navegação é dado agora. */
  claimMissedHeading(): void {
    if (this.missed) {
      this.missed = false;
      this.focusHeading();
    }
  }

  private onRouterEvent(event: Event): void {
    if (!(event instanceof NavigationEnd)) {
      return;
    }
    this.missed = false;
    const path = pathOf(event.urlAfterRedirects);
    const transition = this.transition;
    this.transition = null;
    const isFirstNavigation = this.previousPath === null;
    const isSamePage = this.previousPath === path;
    this.previousPath = path;
    if (isFirstNavigation || isSamePage) {
      return;
    }
    this.focusHeadingWhenReady(transition);
  }

  private focusHeadingWhenReady(transition: TrackedTransition | null): void {
    afterNextRender(
      () => {
        const updated = transition ? Promise.resolve(transition.updateCallbackDone).catch(() => undefined) : null;
        if (updated) {
          void updated.then(() => {
            this.focusHeading();
          });
        } else {
          this.focusHeading();
        }
      },
      { injector: this.injector },
    );
  }

  private focusHeading(): void {
    const heading = this.document.querySelector<HTMLElement>('main h1');
    if (!heading) {
      if (this.document.querySelector('main[data-rf-gated]') !== null) {
        this.missed = true;
      } else if (isDevMode()) {
        console.warn('RouteFocus: a página nova não tem <h1> dentro do <main>; o foco não foi movido.');
      }
      return;
    }
    // Focável por script, fora da ordem do Tab.
    heading.setAttribute('tabindex', '-1');
    heading.focus();
  }
}
