import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Os três benefícios, em colunas que caem para uma no celular. Ícones em cinza: o acento é só de ação (DESIGN.md §4.3). */
@Component({
  selector: 'rf-presentation-benefits',
  templateUrl: './presentation-benefits.html',
  styleUrl: './presentation-benefits.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-presentation-benefits' },
})
export class PresentationBenefits {}
