import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfAmount, type AmountSize } from './rf-amount';

interface AmountArgs {
  value: number | null;
  label: string;
  size: AmountSize;
  approximate: boolean;
  support: string;
}

const documentation = `
Valor em reais, com o rótulo em cima e uma linha de apoio embaixo (conteúdo projetado). Só formata o que a API devolveu:
nenhuma conta com o valor (D-07).

- **\`display\`** (64px, 40px no celular): o número dominante da Início. **\`hero\`** (44px): o número do Detalhe. Nos
  dois, os centavos ficam com metade do tamanho e em \`--color-text-muted\`; o valor continua inteiro para o leitor de
  tela. **\`body\`** (15px): dentro de texto e de listas, sem separar os centavos.
- **\`approximate\`:** mostra "cerca de" antes do valor, no tamanho do texto (não no do número). Use em todo valor
  estimado ou projetado (princípio 4 do DESIGN.md).
- **\`value\` nulo:** mostra um traço e, só para o leitor de tela, "sem valor". Nunca inventa número (UI-09).
- JetBrains Mono, \`tabular-nums\`, e \`--tracking-tight\` no \`display\`.

**Leitor de tela:** o bloco visual inteiro (parte principal, centavos e "cerca de") tem \`aria-hidden="true"\`, e o valor
completo vai num texto só para leitor ao lado. Assim ele lê "R$ 51.913,12" uma vez só, e não "R$ 51.913" e ",12" em
separado. O rótulo fica visível e é lido antes do valor.

\`\`\`html
<rf-amount label="Se você resgatar tudo hoje, recebe" [value]="51913.12" size="display">
  Você colocou R$ 48.200,00 e ganhou R$ 3.713,12, já descontado o imposto.
</rf-amount>
\`\`\`

## Teclado

O valor não é interativo: não entra na ordem do Tab e não responde a nenhuma tecla. Quem usa leitor de tela o encontra
na ordem da página, depois do rótulo, lido por inteiro.
`;

const stage = '.stage { max-inline-size: calc(100vw - var(--space-8)); }';

const meta: Meta<AmountArgs> = {
  title: 'Componentes/Valor',
  component: RfAmount,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [RfAmount] })],
  parameters: { docs: { description: { component: documentation } } },
  args: {
    value: 51913.12,
    label: 'Se você resgatar tudo hoje, recebe',
    size: 'display',
    approximate: false,
    support: 'Você colocou R$ 48.200,00 e ganhou R$ 3.713,12, já descontado o imposto.',
  },
  argTypes: {
    value: {
      control: 'number',
      description: 'Valor da API. Nulo mostra um traço e "sem valor" para o leitor de tela.',
      table: { type: { summary: 'number | null' } },
    },
    label: { control: 'text', description: 'O que o valor representa. Visível e lido antes do valor.' },
    size: {
      control: 'inline-radio',
      options: ['display', 'hero', 'body'],
      description: 'Número dominante da Início, número do Detalhe, ou valor no texto (sem separar os centavos).',
      table: { type: { summary: "'display' | 'hero' | 'body'" }, defaultValue: { summary: 'body' } },
    },
    approximate: {
      control: 'boolean',
      description: 'Mostra "cerca de" antes do valor, para valor estimado ou projetado.',
      table: { type: { summary: 'boolean' }, defaultValue: { summary: 'false' } },
    },
    support: { control: 'text', description: 'Linha de apoio (conteúdo projetado).' },
  },
  render: (args) => ({
    props: args,
    template: `
      <div class="stage">
        <rf-amount [label]="label" [value]="value" [size]="size" [approximate]="approximate">{{ support }}</rf-amount>
      </div>`,
    styles: [stage],
  }),
};

export default meta;
type Story = StoryObj<AmountArgs>;

export const Display: Story = {};

export const Hero: Story = {
  args: { size: 'hero', label: 'Se você resgatar hoje, recebe', value: 8412.07, support: '' },
};

export const Corpo: Story = {
  name: 'Corpo (body)',
  args: { size: 'body', label: 'Imposto de Renda até agora', value: 512.88, support: '' },
};

export const CercaDe: Story = {
  name: 'Cerca de',
  args: {
    size: 'hero',
    approximate: true,
    label: 'Se esperar até o vencimento, recebe',
    value: 11900,
    support: 'Estimativa: usa a inflação do mês passado para os meses que ainda não saíram.',
  },
};

export const SemValor: Story = {
  name: 'Sem valor',
  args: { size: 'hero', value: null, label: 'Se você resgatar hoje, recebe', support: '' },
};
