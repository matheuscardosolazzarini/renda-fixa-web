import { DOCUMENT } from '@angular/common';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  untracked,
} from '@angular/core';
import { AMOUNTS_HIDDEN, HIDDEN_AMOUNT, HIDDEN_AMOUNT_SPOKEN } from '../../format/amounts-hidden';
import { RfCurrencyPipe } from '../../format/rf-currency.pipe';
import { readAmountMotion } from './amount-motion';

// O formatador põe este espaço entre "R$" e o número. Ele segue no texto; a quebra só é permitida depois dele.
const NO_BREAK_SPACE = String.fromCodePoint(0xa0);

export type AmountSize = 'display' | 'hero' | 'body';

interface AmountParts {
  /** O símbolo e o espaço sem quebra que o segue (`R$ `), ou vazio quando o valor não tem símbolo. */
  lead: string;
  /** O resto antes dos centavos (`51.913`), ou o valor inteiro quando os centavos não se separam. */
  rest: string;
  /** A vírgula e os centavos (`,12`), ou `null` quando não se separam. */
  cents: string | null;
}

/**
 * Valor em reais com os centavos menores. O bloco visual inteiro é `aria-hidden`, e o valor completo vai num texto só
 * para leitor de tela, para ninguém ouvir "R$ 51.913" e depois ",12" separados. Só formata: nenhuma conta com o valor
 * (D-07). Os centavos são separados na string já formatada, depois da última vírgula. Entre "R$" e o número há uma
 * oportunidade de quebra (`<wbr>`), para o número grande caber em tela estreita com a fonte aumentada (R1).
 *
 * Com `animate` o bloco visual sobe de zero até o valor (`--duration-data` e `--ease-out`), quadro a quadro. O texto
 * para leitor de tela já nasce com o valor final e não muda durante a subida. A interpolação só desenha, como a
 * geometria da barra; o último quadro mostra o `value` recebido, não o resultado dela.
 *
 * Com "Esconder valores" ligado (UI-19) o número vira quatro pontos, e "valor escondido" para o leitor de tela. O rótulo,
 * o "cerca de", o sinal e a nota continuam. Esconder para a subida na hora; mostrar traz o valor final, sem subir.
 */
@Component({
  selector: 'rf-amount',
  templateUrl: './rf-amount.html',
  styleUrl: './rf-amount.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'rf-amount',
    '[class.rf-amount--display]': "size() === 'display'",
    '[class.rf-amount--hero]': "size() === 'hero'",
    '[class.rf-amount--body]': "size() === 'body'",
  },
})
export class RfAmount {
  /** Valor vindo da API. `null` mostra um traço e "sem valor" para o leitor, sem inventar número (UI-09). */
  readonly value = input.required<number | null>();
  /** O que o valor representa ("Se você resgatar tudo hoje, recebe"). Fica visível e é lido antes do valor. */
  readonly label = input.required<string>();
  /** `display` (Início), `hero` (Detalhe) ou `body` (dentro de texto, sem separar os centavos). */
  readonly size = input<AmountSize>('body');
  /** Valor estimado: mostra "cerca de" antes dele (DESIGN.md, princípio 4). */
  readonly approximate = input(false, { transform: booleanAttribute });
  /** Sobe de zero até o valor na primeira exibição e a cada mudança de `value`. Com movimento reduzido, não sobe. */
  readonly animate = input(false, { transform: booleanAttribute });
  /** Há uma nota sobre o valor: "*" para quem vê e " (veja a nota)" para o leitor de tela. */
  readonly note = input(false, { transform: booleanAttribute });

  private readonly currency = new RfCurrencyPipe();
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly view = inject(DOCUMENT).defaultView;
  private readonly hidden = inject(AMOUNTS_HIDDEN);

  /**
   * O valor que o bloco visual desenha enquanto sobe; `null` quando ele desenha o `value`. Começa em zero já no
   * primeiro render, e a cada novo `value`, para o valor final não piscar antes da subida. Escondido não há o que subir, e
   * o valor que acaba de voltar a aparecer já aparece final.
   */
  private readonly frame = linkedSignal<{ value: number | null; animate: boolean; hidden: boolean }, number | null>({
    source: () => ({ value: this.value(), animate: this.animate(), hidden: this.hidden() }),
    computation: ({ value, animate, hidden }, previous) =>
      animate && !hidden && !previous?.source.hidden && value !== null && Number.isFinite(value) && this.motionAllowed()
        ? 0
        : null,
  });

  protected readonly parts = computed<AmountParts | null>(() => {
    const shown = this.frame() ?? this.value();
    if (shown === null) return null;
    return this.hidden()
      ? { lead: '', rest: this.mask(HIDDEN_AMOUNT), cents: null }
      : this.split(this.currency.transform(shown));
  });

  /** O valor completo e final, para o leitor de tela (`R$ 51.913,12`), ou o aviso de que ele está escondido. */
  protected readonly spoken = computed(() =>
    this.hidden() ? this.mask(HIDDEN_AMOUNT_SPOKEN) : this.currency.transform(this.value()),
  );

  constructor() {
    effect((onCleanup) => {
      const target = this.value();
      this.hidden(); // esconder no meio da subida cancela os quadros pendentes (a limpeza deste efeito)
      untracked(() => {
        if (target === null || this.frame() === null) {
          return;
        }
        const view = this.view;
        const motion = view ? readAmountMotion(view, this.element) : null;
        if (!view || !motion) {
          this.frame.set(null);
          return;
        }
        let start: number | null = null;
        let pending = 0;
        const tick = (now: number): void => {
          start ??= now;
          const progress = Math.min(Math.max((now - start) / motion.durationMs, 0), 1);
          if (progress >= 1) {
            this.frame.set(null);
            return;
          }
          this.frame.set(target * motion.ease(progress));
          pending = view.requestAnimationFrame(tick);
        };
        pending = view.requestAnimationFrame(tick);
        onCleanup(() => {
          view.cancelAnimationFrame(pending);
        });
      });
    });
  }

  /** Sem `matchMedia` (ambiente de teste, WebView antiga) o movimento não é dado como permitido. */
  private motionAllowed(): boolean {
    const view: Partial<Window> | null = this.view;
    return view?.matchMedia?.('(prefers-reduced-motion: no-preference)').matches ?? false;
  }

  /** O texto que substitui o número, com o sinal do negativo na frente: só o número some. */
  private mask(text: string): string {
    return this.currency.transform(this.value()).startsWith('-') ? `-${text}` : text;
  }

  private split(full: string): AmountParts {
    const comma = full.lastIndexOf(',');
    const separated = this.size() !== 'body' && comma !== -1;
    const main = separated ? full.slice(0, comma) : full;
    const gap = main.indexOf(NO_BREAK_SPACE) + 1;
    return { lead: main.slice(0, gap), rest: main.slice(gap), cents: separated ? full.slice(comma) : null };
  }
}
