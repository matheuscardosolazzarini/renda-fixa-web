import { ChangeDetectionStrategy, Component } from '@angular/core';

interface Decision {
  readonly title: string;
  readonly text: string;
}

/**
 * As decisões que valem contar. Cada frase tem fonte nos documentos dos repositórios (ver o relatório do P9 da W5): D-07
 * da `ARQUITETURA.md` do front, RN-01, RN-08 a RN-10 e a decisão sobre o Tesouro da `ESPECIFICACAO.md` da API, `DESIGN.md`
 * §8 e o critério da F7 do `ROADMAP.md` da API (a Calculadora do Cidadão).
 */
@Component({
  selector: 'rf-about-decisions',
  templateUrl: './about-decisions.html',
  styleUrl: './about-decisions.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-about-decisions' },
})
export class AboutDecisions {
  protected readonly decisions: readonly Decision[] = [
    {
      title: 'Nenhum cálculo de dinheiro no navegador',
      text: 'Imposto, IOF, projeção e acumulados vêm prontos da API. O front só formata.',
    },
    {
      title: 'Dias úteis da ANBIMA',
      text: 'Prefixado, CDI e IPCA+ contam dias úteis na base 252, com os feriados nacionais da ANBIMA de 2020 a 2050.',
    },
    {
      title: 'Projeção honesta',
      text: 'O valor no vencimento supõe o CDI e a inflação mais recentes e vem marcado como estimativa.',
    },
    {
      title: 'Tesouro pela curva',
      text: 'Sem marcação a mercado: antes do vencimento a tela mostra o valor pela taxa contratada e avisa que o preço do dia pode ser maior ou menor.',
    },
    {
      title: 'Confere com a Calculadora do Cidadão',
      text: 'Um CDB de 100% do CDI num período real bate com a Calculadora do Cidadão do Banco Central, com ± R$ 0,01 de diferença sobre R$ 1.000.',
    },
  ];
}
