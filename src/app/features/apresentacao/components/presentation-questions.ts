import { ChangeDetectionStrategy, Component } from '@angular/core';

interface Question {
  readonly question: string;
  readonly answer: string;
}

/** As dúvidas comuns em `<details>` nativo, que abre por teclado sem script. */
@Component({
  selector: 'rf-presentation-questions',
  templateUrl: './presentation-questions.html',
  styleUrl: './presentation-questions.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-presentation-questions' },
})
export class PresentationQuestions {
  protected readonly questions: readonly Question[] = [
    {
      question: 'Preciso conectar a conta do meu banco?',
      answer: 'Não. Você mesmo digita os dados do investimento. O Rende nunca pede senha de banco.',
    },
    {
      question: 'De onde vêm os números?',
      answer:
        'O CDI vem do Banco Central e a inflação, do IBGE. O Imposto de Renda e o IOF seguem as tabelas da Receita Federal, e os dias úteis seguem o calendário da ANBIMA.',
    },
    {
      question: 'O Rende me diz onde investir?',
      answer:
        'Não. Ele mostra quanto os seus investimentos rendem, mas não recomenda nenhum. A decisão continua sendo sua.',
    },
  ];
}
