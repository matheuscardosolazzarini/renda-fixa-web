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

/** A janela, com o `ResizeObserver` opcional: há ambientes de teste e WebViews antigas sem ele. */
type View = Partial<Window> & { ResizeObserver?: typeof ResizeObserver };

/**
 * Moldura de uma tabela de dados: a `<table>` nativa é projetada (com `<caption>`, `<thead>` e `<tbody>` do
 * consumidor) e o componente só a veste. Com mais de 44rem de largura, é a tabela do artboard `Detalhe`; com 44rem ou
 * menos (container query, `rf-table-cards` em `_breakpoints.scss`: com a fonte padrão, em janelas de até ~780px; com a
 * fonte em 200%, sempre no Detalhe; sete dígitos só justificam o valor de 44rem), cada linha vira um cartão, e o
 * rótulo de cada valor sai do `data-label` da célula (CSS, com texto alternativo vazio, para o leitor de tela não ler
 * o rótulo duas vezes).
 *
 * Como o cartão troca o `display`, o Chromium e o WebKit deixam de tratar a tabela como tabela. Por isso, só nesse
 * layout, o componente escreve `role` na tabela projetada e a mantém assim quando linhas chegam depois. Quem decide se
 * é cartão é o CSS: o componente lê o `display` calculado da tabela (`block` nos cartões) a cada mudança de tamanho do
 * host ou da tabela, em vez de repetir o limite da container query em JavaScript.
 *
 * Usa `ViewEncapsulation.None` porque a tabela projetada pertence ao template de quem usa o componente e não recebe o
 * atributo de escopo. Os seletores são todos `.rf-table…` (BEM), então não vazam.
 */
@Component({
  selector: 'rf-table',
  template: '<div class="rf-table__frame"><ng-content select="table" /></div>',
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
  private readonly view = inject(DOCUMENT).defaultView as View | null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const view = this.view;
      // Sem `ResizeObserver` não há como acompanhar o layout: a tabela fica nativa.
      if (!view?.ResizeObserver || !view.getComputedStyle) {
        return;
      }

      let observedTable: HTMLTableElement | null = null;
      const resizeObserver = new view.ResizeObserver(() => {
        sync();
      });

      const sync = (): void => {
        const table = this.host.querySelector('table');
        if (!table) {
          return;
        }
        if (table !== observedTable) {
          // A tabela muda de tamanho quando o layout vira (e quando a fonte muda, sem o host mudar de largura).
          resizeObserver.observe(table);
          observedTable = table;
        }
        if (view.getComputedStyle?.(table).display === 'block') {
          applyTableRoles(table);
        } else {
          removeTableRoles(table);
        }
      };

      resizeObserver.observe(this.host);
      sync();

      // Linhas novas (um depósito a mais, uma nova leitura) chegam sem papel: o observador as alcança.
      const mutationObserver = new MutationObserver(sync);
      mutationObserver.observe(this.host, { childList: true, subtree: true });
      destroyRef.onDestroy(() => {
        resizeObserver.disconnect();
        mutationObserver.disconnect();
      });
    });
  }
}
