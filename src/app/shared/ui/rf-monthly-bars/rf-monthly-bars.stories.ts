import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfMonthlyBars, type MonthlyBar } from './rf-monthly-bars';
import { ALL_ZERO, CDI_13_MONTHS, illustrativeMonths, IPCA_12_MONTHS } from './testing/monthly-bars.fixtures';

interface MonthlyBarsArgs {
  bars: readonly MonthlyBar[];
  indicator: string;
  article: 'o' | 'a';
  valueLabel: string;
  negativeNote?: string;
}

const documentation = `
Gráfico de barras mês a mês do CDI e da inflação, com a tabela equivalente ("Ver em tabela") logo abaixo. SVG próprio,
sem biblioteca de gráfico.

- **Entradas:** \`bars\` (\`MonthlyBar\`: \`month\`, \`value\` em pontos percentuais como a API manda, \`partial\`, \`from\` e
  \`to\`), \`indicator\` ("CDI" ou "inflação") com \`article\` ("o" ou "a"), e \`valueLabel\`, o rótulo da coluna da tabela
  ("CDI no mês"). O componente não importa o contrato da API: quem usa mapeia. Com a lista vazia não desenha nada.
- **Geometria (D-07, só para desenhar):** a altura de cada barra é o valor sobre o maior valor absoluto da lista, vezes a
  altura útil. A barra negativa (deflação) desce da linha de base. Com todos os meses em 0,00% as barras têm altura zero e
  só a linha de base aparece. O resultado nunca vira texto nem \`aria-label\`; os rótulos são o próprio \`value\`.
- **Cores e forma:** positivo em \`--color-chart-yield\`, deflação em \`--color-chart-tax\` com o sinal no rótulo, e o mês
  contado só em parte só com o contorno tracejado, sem preenchimento. A linha de base é \`--color-border-field\`. Em cores
  forçadas, barras e linha em \`CanvasText\`, e o parcial continua tracejado.
- **Leiaute pela largura disponível, não pela contagem:** o componente mede a própria largura e a do rótulo mais largo na
  fonte atual. Quando cada coluna comporta o rótulo, desenha **colunas com rótulos** (valor em cima da positiva e embaixo da
  negativa, mês curto e o ano numa linha própria, uma vez por ano). Quando não comporta, e a lista tem até 24 meses, desenha
  **barras horizontais** (mês à esquerda, barra, valor à direita); se a barra ao lado do mês e do valor ficasse com menos
  de duas vezes a largura do valor (a fonte em 200% no celular), o mês e o valor vão numa linha e a barra, na largura toda,
  na de baixo (**linhas empilhadas**). Acima de 24 meses (até 120) desenha **colunas sem rótulo
  de valor**, com o eixo só com o ano, pulando os anos que não cabem. Os rótulos são texto que cresce com a fonte do
  navegador, nunca escalado por \`viewBox\`, e nenhum se sobrepõe a outro de 360 a 1440 px, com a fonte padrão e em 200%.
- **Leitor de tela:** o SVG é \`role="img"\` com um \`aria-label\` curto, sem valores, que manda para "Ver em tabela". Todo
  texto do gráfico é \`aria-hidden\`. A tabela (\`rf-table\`, com \`<caption>\`) tem um mês por linha, e o mês contado só em
  parte diz o pedaço ("a partir de", "até" ou "de … a …").
- **Movimento:** as barras crescem da linha de base (900ms, \`--ease-out\`). Com \`prefers-reduced-motion: reduce\` nada se mexe.

## Teclado

O gráfico não é interativo. O único foco do componente é o \`<summary>\` de "Ver em tabela": Tab chega nele, Enter e
Espaço abrem e fecham a tabela. Quem usa leitor de tela ouve a descrição curta do gráfico e, em "Ver em tabela", lê os
valores como uma tabela.
`;

// O Storybook centraliza com 1rem de margem de cada lado: 2rem (não px) para a história caber também com a fonte do navegador em 200%.
const stage = '.stage { inline-size: var(--content-max); max-inline-size: calc(100vw - 2rem); }';

const meta: Meta<MonthlyBarsArgs> = {
  title: 'Componentes/Gráfico mensal',
  component: RfMonthlyBars,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [RfMonthlyBars] })],
  parameters: { docs: { description: { component: documentation } } },
  args: {
    bars: CDI_13_MONTHS,
    indicator: 'CDI',
    article: 'o',
    valueLabel: 'CDI no mês',
  },
  argTypes: {
    bars: {
      control: 'object',
      description: 'Os meses, do mais antigo ao mais novo: `{ month, value, partial, from, to }`.',
      table: { type: { summary: 'MonthlyBar[]' } },
    },
    indicator: {
      control: 'text',
      description:
        'Nome do indicador, sem artigo: "CDI" ou "inflação". Entra no `aria-label`, no `<caption>` e em "Ver em tabela".',
      table: { type: { summary: 'string' } },
    },
    article: {
      control: 'inline-radio',
      options: ['o', 'a'],
      description: 'Artigo do indicador, para a frase concordar: "do CDI", "da inflação".',
      table: { type: { summary: "'o' | 'a'" }, defaultValue: { summary: "'o'" } },
    },
    valueLabel: {
      control: 'text',
      description: 'Rótulo da coluna dos valores na tabela: "CDI no mês" ou "Inflação no mês".',
      table: { type: { summary: 'string' } },
    },
    negativeNote: {
      control: 'text',
      description:
        'Frase da legenda quando há mês negativo. Sem ela, vale a da inflação, que acompanha o leiaute: "abaixo da linha" nas colunas e "à esquerda da linha" nas barras horizontais.',
      table: { type: { summary: 'string' } },
    },
  },
  render: (args) => ({
    props: args,
    template: `<div class="stage"><rf-monthly-bars [bars]="bars" [indicator]="indicator" [article]="article" [valueLabel]="valueLabel" [negativeNote]="negativeNote" /></div>`,
    styles: [stage],
  }),
};

export default meta;
type Story = StoryObj<MonthlyBarsArgs>;

export const CdiTrezeMeses: Story = { name: '13 meses de CDI, dois parciais' };

export const InflacaoDozeMeses: Story = {
  name: '12 meses de inflação, com deflação',
  args: {
    bars: IPCA_12_MONTHS,
    indicator: 'inflação',
    article: 'a',
    valueLabel: 'Inflação no mês',
  },
};

export const UmMes: Story = {
  name: 'Um mês só',
  args: { bars: CDI_13_MONTHS.slice(1, 2) },
};

export const VinteEQuatroMeses: Story = {
  name: '24 meses',
  args: { bars: illustrativeMonths(2025, 24) },
};

export const CentoEVinteMeses: Story = {
  name: '120 meses (valores ilustrativos)',
  args: { bars: illustrativeMonths(2017, 120) },
};

// Um contêiner de 12rem (em `rem`, para a história continuar estreita com a fonte do navegador em 200%): a barra ao lado do mês e
// do valor ficaria com menos de duas vezes a largura do valor, então o componente empilha, com a fonte padrão.
const narrowStage = '.stage { inline-size: 12rem; max-inline-size: calc(100vw - 2rem); }';

export const Empilhado: Story = {
  name: 'Empilhado (contêiner estreito)',
  args: {
    bars: IPCA_12_MONTHS,
    indicator: 'inflação',
    article: 'a',
    valueLabel: 'Inflação no mês',
  },
  render: (args) => ({
    props: args,
    template: `<div class="stage"><rf-monthly-bars [bars]="bars" [indicator]="indicator" [article]="article" [valueLabel]="valueLabel" [negativeNote]="negativeNote" /></div>`,
    styles: [narrowStage],
  }),
};

export const TodosEmZero: Story = {
  name: 'Todos os meses em zero',
  args: { bars: ALL_ZERO },
};
