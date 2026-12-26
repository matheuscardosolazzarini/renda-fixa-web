import { ChangeDetectionStrategy, Component } from '@angular/core';

interface Step {
  readonly number: string;
  readonly title: string;
  readonly text: string;
}

/** Os três passos numa lista ordenada. O "01" a "03" é só enfeite visual: o `<ol>` já numera. */
@Component({
  selector: 'rf-presentation-steps',
  templateUrl: './presentation-steps.html',
  styleUrl: './presentation-steps.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-presentation-steps' },
})
export class PresentationSteps {
  protected readonly steps: readonly Step[] = [
    {
      number: '01',
      title: 'Cadastre o que você tem',
      text: 'Você cria uma conta com e-mail e senha. O tipo, quanto rende e o vencimento estão no extrato do seu banco ou corretora.',
    },
    {
      number: '02',
      title: 'Registre os depósitos',
      text: 'Quanto você colocou e em que dia. É a data que define o seu imposto.',
    },
    {
      number: '03',
      title: 'Acompanhe o que fica para você',
      text: 'Hoje e no vencimento, sempre com os valores atualizados.',
    },
  ];
}
