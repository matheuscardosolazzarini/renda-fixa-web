import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RfSkeleton } from '../../../shared/ui/rf-skeleton/rf-skeleton';

/**
 * Esqueleto da Início no formato da tela: o número dominante, a barra de composição e a lista. Só aparece no primeiro
 * carregamento. A região que o contém carrega o `aria-busy`; aqui só o texto "Carregando" para o leitor de tela.
 */
@Component({
  selector: 'rf-home-skeleton',
  imports: [RfSkeleton],
  templateUrl: './home-skeleton.html',
  styleUrl: './home-skeleton.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-home-skeleton' },
})
export class HomeSkeleton {}
