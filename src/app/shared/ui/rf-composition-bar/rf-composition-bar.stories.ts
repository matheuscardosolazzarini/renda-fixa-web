import { signal } from '@angular/core';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { AMOUNTS_HIDDEN } from '../../format/amounts-hidden';
import { RfCompositionBar, type CompositionSegment } from './rf-composition-bar';

interface CompositionBarArgs {
  total: number;
  segments: CompositionSegment[];
  label: string;
  approximate: boolean;
}

const documentation = `
Barra de composição do valor de hoje: o que você colocou, o que ficou para você, o Imposto de Renda e o IOF, com a
legenda embaixo. SVG próprio, sem biblioteca de gráfico.

- **Entradas:** \`total\` (o \`grossAmount\` da API) e \`segments\` (\`kind\`: \`invested\`, \`net-yield\`, \`tax\` ou \`iof\`;
  \`label\`; \`amount\` como magnitude). Os quatro valores vêm da API e somam o bruto. O componente **nunca soma** os
  \`amount\` para descobrir o total.
- **Geometria (única conta, D-07):** a largura de cada segmento é \`amount / total\` e o início é a soma das frações
  anteriores, em \`%\` do trilho. Só posiciona o retângulo. O resultado nunca vira texto, \`aria-label\` ou percentual
  na tela.
- **Separação:** uma linha de \`--chart-gap\` (2px reais, o SVG não escala) na cor da superfície sobre cada junção. Ela
  não tira área de nenhum segmento. O que passar do trilho é recortado, sem normalizar. Um segmento mais estreito que a
  separação fica coberto por ela e continua na legenda.
- **\`total\` zero ou negativo:** só o trilho. **\`amount\` zero:** o segmento não é desenhado e continua na legenda,
  como "R$ 0,00" sem sinal, em tom apagado. **\`net-yield\` negativo (deflação):** não é desenhado, e a legenda mostra
  "−" em \`--color-negative\`.
- **Legenda:** é uma \`<dl>\` (rótulo em \`<dt>\`, valor em \`<dd>\`). Sinais da seção 4.3: "+" no que ficou, "−" (U+2212)
  no imposto e no IOF, separados do "R$" por um espaço sem quebra. Cor, sinal e rótulo andam juntos.
- **Leitor de tela:** o SVG tem \`role="img"\` e um \`aria-label\` curto, sem valores ("Composição do valor de hoje",
  ajustável por \`label\`). **A legenda é o equivalente textual do gráfico**: telas que a usam não precisam de um
  "Ver em tabela" para ele.
- **\`approximate\`:** quando o consolidado ou a projeção é estimado ou projetado (CA-03, UI-09), a legenda põe "cerca de"
  antes do sinal de cada valor, menos "Você colocou" (é o que a pessoa depositou) e os zeros.
- **"Esconder valores" (UI-19):** os números da legenda viram pontos ("valor escondido" para o leitor de tela), e as larguras
  do desenho passam a ter uma casa só: com todas elas, a proporção permitiria refazer os centavos.
- Movimento: a barra cresce a partir da base (900ms). Com \`prefers-reduced-motion: reduce\` ela aparece pronta.

## Teclado

A barra não é interativa: não entra na ordem do Tab e não responde a nenhuma tecla. Quem usa leitor de tela ouve a
descrição curta do gráfico e depois lê a legenda como uma lista de termos e valores.
`;

const stage = '.stage { inline-size: var(--content-max); max-inline-size: calc(100vw - var(--space-8)); }';

const invested = (amount: number): CompositionSegment => ({ kind: 'invested', label: 'Você colocou', amount });
const netYield = (amount: number): CompositionSegment => ({ kind: 'net-yield', label: 'Ficou para você', amount });
const tax = (amount: number): CompositionSegment => ({ kind: 'tax', label: 'Imposto de Renda', amount });
const iof = (amount: number): CompositionSegment => ({ kind: 'iof', label: 'IOF', amount });

const meta: Meta<CompositionBarArgs> = {
  title: 'Componentes/Barra de composição',
  component: RfCompositionBar,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [RfCompositionBar] })],
  parameters: { docs: { description: { component: documentation } } },
  args: {
    total: 52426,
    segments: [invested(48200), netYield(3713.12), tax(512.88), iof(0)],
    label: 'Composição do valor de hoje',
    approximate: false,
  },
  argTypes: {
    total: {
      control: 'number',
      description: 'O valor bruto da API, base das larguras. Zero ou negativo desenha só o trilho.',
      table: { type: { summary: 'number' } },
    },
    segments: {
      control: 'object',
      description: 'Segmentos na ordem da barra e da legenda: `{ kind, label, amount }`, com `amount` em magnitude.',
      table: { type: { summary: 'CompositionSegment[]' } },
    },
    approximate: {
      control: 'boolean',
      description:
        'Valores estimados ou projetados (CA-03): a legenda leva "cerca de" antes de cada valor, menos "Você colocou" e os zeros.',
      table: { type: { summary: 'boolean' }, defaultValue: { summary: 'false' } },
    },
    label: {
      control: 'text',
      description: 'Descrição curta para o leitor de tela. Sem valores nem percentuais.',
      table: { type: { summary: 'string' }, defaultValue: { summary: 'Composição do valor de hoje' } },
    },
  },
  render: (args) => ({
    props: args,
    template: `<div class="stage"><rf-composition-bar [total]="total" [segments]="segments" [label]="label" [approximate]="approximate" /></div>`,
    styles: [stage],
  }),
};

export default meta;
type Story = StoryObj<CompositionBarArgs>;

export const InvestimentoTipico: Story = { name: 'Investimento típico' };

export const ComIof: Story = {
  name: 'Com IOF',
  args: {
    total: 10900,
    segments: [invested(10000), netYield(600), tax(200), iof(100)],
  },
};

export const ComZero: Story = {
  name: 'Com zero',
  args: {
    total: 5000,
    segments: [invested(5000), netYield(0), tax(0), iof(0)],
  },
};

export const TotalZero: Story = {
  name: 'Total zero',
  args: {
    total: 0,
    segments: [invested(0), netYield(0), tax(0), iof(0)],
  },
};

export const Aproximado: Story = {
  name: 'Aproximado (estimado ou projetado)',
  args: {
    approximate: true,
    total: 52426,
    segments: [invested(48200), netYield(3713.12), tax(512.88), iof(0)],
  },
};

export const RendimentoNegativo: Story = {
  name: 'Rendimento negativo',
  args: {
    total: 1000,
    segments: [invested(1000), netYield(-150.5), tax(0), iof(0)],
  },
};

export const Escondido: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Com "Esconder valores" ligado: os sinais e as cores ficam, os números somem, e o desenho é arredondado.',
      },
    },
  },
  decorators: [moduleMetadata({ providers: [{ provide: AMOUNTS_HIDDEN, useValue: signal(true) }] })],
};
