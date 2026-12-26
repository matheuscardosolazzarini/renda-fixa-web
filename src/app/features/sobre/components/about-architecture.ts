import { ChangeDetectionStrategy, Component } from '@angular/core';

interface FlowNode {
  readonly title: string;
  readonly text: string;
}

/**
 * O fluxo da arquitetura: caixas ligadas por seta, uma lista ordenada por linha. A seta é só desenho (`aria-hidden`); a
 * lista ordenada já diz a sequência. As bordas são `--color-border-strong`, sem destaque em gelo (acento único, `DESIGN.md`
 * §4.3).
 */
@Component({
  selector: 'rf-about-architecture',
  templateUrl: './about-architecture.html',
  styleUrl: './about-architecture.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'rf-about-architecture' },
})
export class AboutArchitecture {
  protected readonly flows: readonly (readonly FlowNode[])[] = [
    [
      { title: 'Angular 22', text: 'signals, SignalStore, SCSS' },
      { title: 'API .NET 8', text: 'camadas Domain, Application, Infrastructure e Api' },
      { title: 'PostgreSQL 16', text: 'EF Core e migrations' },
    ],
    [
      { title: 'Login .NET 10', text: 'contas, sessão e o token que a API confere' },
      { title: 'PostgreSQL 16', text: 'banco só das contas' },
    ],
    [
      { title: 'Banco Central (SGS)', text: 'CDI e IPCA importados sozinhos' },
      { title: 'Importação diária', text: 'retry e resiliência HTTP' },
    ],
  ];
}
