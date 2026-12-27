import { DOCUMENT } from '@angular/common';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'link' | 'danger';

/** Eventos que ativam o botão ou abrem o destino da âncora e que o carregamento barra, na captura. */
const BLOCKED_EVENTS = ['click', 'auxclick'] as const;

/**
 * Botão do design system. Aplica-se ao `<button>` ou ao `<a>` nativo, que continua sendo o elemento da página.
 * Em carregamento o botão segue focável (`aria-disabled`, não `disabled`) e o clique, inclusive o do meio, é barrado na
 * fase de captura.
 */
@Component({
  selector: 'button[rf-button], a[rf-button]',
  templateUrl: './rf-button.html',
  // O hover de todas as variantes e a `danger` ficam no segundo arquivo (orçamento de estilo). A ordem importa.
  styleUrls: ['./rf-button.scss', './rf-button-reactions.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'rf-button',
    '[class.rf-button--primary]': "variant() === 'primary'",
    '[class.rf-button--secondary]': "variant() === 'secondary'",
    '[class.rf-button--link]': "variant() === 'link'",
    '[class.rf-button--danger]': "variant() === 'danger'",
    '[class.rf-button--inline]': 'inline()',
    '[class.rf-button--loading]': 'loading()',
    '[attr.aria-disabled]': "loading() ? 'true' : null",
    '[attr.data-pulsing]': "pulsing() ? '' : null",
    '(pointerup)': 'release()',
    '(keyup.enter)': 'release()',
    '(keyup.space)': 'releaseSpace()',
    '(animationend)': 'endPulse()',
    '(animationcancel)': 'endPulse()',
  },
})
export class RfButton {
  /** Aparência: `primary` (ação principal), `secondary`, `link` ou `danger` (sair; o fundo coral vem na reação). */
  readonly variant = input<ButtonVariant>('primary');
  /** Ação em andamento: mantém o rótulo, anuncia "Carregando" e barra o clique. */
  readonly loading = input(false, { transform: booleanAttribute });
  /** Só para `link`: o link está dentro de uma frase e segue a exceção de alvo em linha (WCAG 2.5.8). */
  readonly inline = input(false, { transform: booleanAttribute });

  protected readonly pulsing = signal(false);

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly window = inject(DOCUMENT).defaultView;

  constructor() {
    const element = this.element;
    const block = (event: Event): void => {
      if (this.loading()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    // Captura no host: roda antes do `(click)` do consumidor, do `submit` do formulário e do `routerLink`.
    // O `auxclick` (botão do meio) é outro evento: sem ele a âncora abriria o destino em outra aba.
    for (const type of BLOCKED_EVENTS) {
      element.addEventListener(type, block, { capture: true });
    }
    inject(DestroyRef).onDestroy(() => {
      for (const type of BLOCKED_EVENTS) {
        element.removeEventListener(type, block, { capture: true });
      }
    });
  }

  protected release(): void {
    // Sem movimento permitido o keyframe não existe: o atributo ficaria ligado, sem `animationend` para desligá-lo.
    // `Partial`: há janelas (ambientes de teste, WebViews antigas) sem `matchMedia`.
    const view: Partial<Window> | null = this.window;
    const motionAllowed = view?.matchMedia?.('(prefers-reduced-motion: no-preference)').matches ?? false;
    if (this.variant() !== 'link' && !this.loading() && motionAllowed) {
      this.pulsing.set(true);
    }
  }

  // Espaço só ativa o `<button>`; no `<a>` ele rola a página e não pode soltar o pulso.
  protected releaseSpace(): void {
    if (this.element.tagName === 'BUTTON') {
      this.release();
    }
  }

  protected endPulse(): void {
    this.pulsing.set(false);
  }
}
