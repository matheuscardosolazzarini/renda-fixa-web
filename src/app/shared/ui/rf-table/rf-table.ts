import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { applyTableRoles, removeTableRoles } from './table-roles';

/** O mesmo limite do celular de `_breakpoints.scss` (`$mobile-max`): a media query de CSS e esta precisam andar juntas. */
const CARD_LAYOUT_QUERY = '(max-width: 640px)';

/**
 * Moldura de uma tabela de dados: a `<table>` nativa é projetada (com `<caption>`, `<thead>` e `<tbody>` do
 * consumidor) e o componente só a veste. Acima de 640px é a tabela do artboard `Detalhe`; até 640px cada linha vira um
 * cartão, e o rótulo de cada valor sai do `data-label` da célula (CSS, com texto alternativo vazio, para o leitor de
 * tela não ler o rótulo duas vezes).
 *
 * Como o cartão troca o `display`, o Chromium e o WebKit deixam de tratar a tabela como tabela. Por isso, só nesse
 * layout, o componente escreve `role` na tabela projetada e a mantém assim quando linhas chegam depois.
 *
 * Usa `ViewEncapsulation.None` porque a tabela projetada pertence ao template de quem usa o componente e não recebe o
 * atributo de escopo. Os seletores são todos `.rf-table…` (BEM), então não vazam.
 */
@Component({
  selector: 'rf-table',
  template: '<ng-content select="table" />',
  styleUrl: './rf-table.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'rf-table',
    '[class.rf-table--caption-visible]': 'captionVisible()',
  },
})
export class RfTable {
  /** O `<caption>` aparece como título da tabela. Falso (padrão): só o leitor de tela o lê, e a página tem o `<h2>`. */
  readonly captionVisible = input(false, { transform: booleanAttribute });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly view = inject(DOCUMENT).defaultView;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      // `Partial`: há janelas (ambientes de teste, WebViews antigas) sem `matchMedia`. Nelas a tabela fica nativa.
      const view: Partial<Window> | null = this.view;
      const media = view?.matchMedia?.(CARD_LAYOUT_QUERY);
      if (!media) {
        return;
      }

      const sync = (): void => {
        const table = this.host.querySelector('table');
        if (table) {
          if (media.matches) {
            applyTableRoles(table);
          } else {
            removeTableRoles(table);
          }
        }
      };
      sync();

      // Linhas novas (um depósito a mais, uma nova leitura) chegam sem papel: o observador as alcança.
      const observer = new MutationObserver(() => {
        if (media.matches) {
          sync();
        }
      });
      observer.observe(this.host, { childList: true, subtree: true });
      media.addEventListener('change', sync);
      destroyRef.onDestroy(() => {
        observer.disconnect();
        media.removeEventListener('change', sync);
      });
    });
  }
}
