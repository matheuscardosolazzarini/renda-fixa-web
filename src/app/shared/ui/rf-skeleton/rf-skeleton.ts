import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type SkeletonShape = 'line' | 'block' | 'card';

/**
 * Esqueleto de carregamento: só a forma, escondida do leitor de tela (`aria-hidden`). O contêiner da tela carrega
 * o `aria-busy="true"` e um texto "Carregando" só para leitor; veja a documentação do componente.
 */
@Component({
  selector: 'rf-skeleton',
  template: '',
  styleUrl: './rf-skeleton.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'rf-skeleton',
    '[class.rf-skeleton--line]': "shape() === 'line'",
    '[class.rf-skeleton--block]': "shape() === 'block'",
    '[class.rf-skeleton--card]': "shape() === 'card'",
    'aria-hidden': 'true',
  },
})
export class RfSkeleton {
  /** `line` (uma linha de texto), `block` (imagem ou gráfico) ou `card` (cartão inteiro). */
  readonly shape = input<SkeletonShape>('line');
}
