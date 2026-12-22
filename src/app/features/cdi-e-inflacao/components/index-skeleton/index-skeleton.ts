import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RfSkeleton } from '../../../../shared/ui/rf-skeleton/rf-skeleton';

/** O que o esqueleto imita: o cartão do indicador (número e frases) ou a seção do gráfico. */
export type IndexSkeletonPart = 'card' | 'chart';

/**
 * Esqueleto da tela de CDI e inflação no formato final, só na primeira leitura de um indicador (nada pula de lugar
 * quando os dados chegam). A região que o contém carrega o `aria-busy`; aqui só o texto "Carregando" para o leitor de
 * tela, com o nome do que está carregando.
 */
@Component({
  selector: 'rf-index-skeleton',
  imports: [RfSkeleton],
  templateUrl: './index-skeleton.html',
  styleUrl: './index-skeleton.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-index-skeleton' },
})
export class IndexSkeleton {
  readonly part = input.required<IndexSkeletonPart>();
  /** O que carrega, com artigo, para o leitor de tela: "o CDI", "a inflação", "o gráfico do CDI". */
  readonly name = input.required<string>();
}
