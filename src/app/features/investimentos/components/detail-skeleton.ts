import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RfSkeleton } from '../../../shared/ui/rf-skeleton/rf-skeleton';

/** O esqueleto do Detalhe, no formato da tela: o cartão de hoje, o do vencimento e a tabela dos depósitos. */
@Component({
  selector: 'rf-detail-skeleton',
  imports: [RfSkeleton],
  templateUrl: './detail-skeleton.html',
  styleUrl: './detail-skeleton.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-detail-skeleton' },
})
export class DetailSkeleton {}
