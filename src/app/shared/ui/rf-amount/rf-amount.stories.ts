import { signal } from '@angular/core';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { AMOUNTS_HIDDEN } from '../../format/amounts-hidden';
import { RfAmount, type AmountSize } from './rf-amount';

interface AmountArgs {
  value: number | null;
  label: string;
  size: AmountSize;
  approximate: boolean;
  animate: boolean;
  note: boolean;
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
- **\`animate\`:** o número sobe de zero até o valor em \`--duration-data\`, com a curva \`--ease-out\`, na primeira exibição
  e a cada mudança de \`value\`. Só o bloco visual muda: o texto para leitor de tela já tem o valor final e a contagem
  nunca é lida. O último quadro mostra o valor recebido, formatado. Com \`prefers-reduced-motion: reduce\` não há
  contagem, o valor final aparece de imediato.
- **\`note\`:** desenha um asterisco depois do valor e, só para o leitor de tela, acrescenta "(veja a nota)". A nota em si
  é do consumidor e vem logo depois, na ordem de leitura (Tesouro antes do vencimento).
- **"Esconder valores" (UI-19):** o número vira quatro pontos e o leitor de tela ouve "valor escondido". O rótulo, o "cerca
  de", o sinal e a nota continuam. Esconder no meio da subida para a contagem; mostrar traz o valor final, sem subir de novo.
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
    animate: false,
    note: false,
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
    animate: {
      control: 'boolean',
      description:
        'O número sobe de zero até o valor. O leitor de tela lê só o valor final. Com movimento reduzido não sobe.',
      table: { type: { summary: 'boolean' }, defaultValue: { summary: 'false' } },
    },
    note: {
      control: 'boolean',
      description: 'Asterisco depois do valor e "(veja a nota)" só para o leitor de tela. A nota vem logo depois.',
      table: { type: { summary: 'boolean' }, defaultValue: { summary: 'false' } },
    },
    support: { control: 'text', description: 'Linha de apoio (conteúdo projetado).' },
  },
  render: (args) => ({
    props: args,
    template: `
      <div class="stage">
        <rf-amount [label]="label" [value]="value" [size]="size" [approximate]="approximate" [animate]="animate" [note]="note">{{ support }}</rf-amount>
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

export const SobeAteOValor: Story = {
  name: 'Sobe até o valor',
  parameters: {
    docs: {
      description: {
        story:
          'O número sobe de zero até o valor em `--duration-data`. Mude o valor no painel para ver a subida de novo. O leitor de tela lê só "R$ 51.913,12", nunca a contagem.',
      },
    },
  },
  args: { animate: true, support: 'Você colocou R$ 48.200,00 e ganhou R$ 3.713,12, já descontado o imposto.' },
};

export const MovimentoReduzido: Story = {
  name: 'Movimento reduzido',
  parameters: {
    docs: {
      description: {
        story:
          'Igual à anterior (`animate` ligado), mas com `prefers-reduced-motion: reduce` no sistema: nenhum quadro é desenhado e o valor final aparece já na primeira exibição. O Storybook e os testes de ponta a ponta rodam com esse modo ligado.',
      },
    },
  },
  args: {
    animate: true,
    label: 'Com “reduzir movimento” ligado, recebe',
    support: 'Sem contagem: o valor final aparece de imediato.',
  },
};

export const ComNota: Story = {
  name: 'Com nota',
  parameters: {
    docs: {
      description: {
        story:
          'O asterisco fica no bloco visual. O leitor de tela ouve "R$ 8.412,07 (veja a nota)", e a nota vem logo depois, na ordem de leitura.',
      },
    },
  },
  args: {
    size: 'hero',
    note: true,
    label: 'Se você resgatar hoje, recebe',
    value: 8412.07,
    support: '* Valor pela taxa contratada. Vendendo antes do vencimento, o preço do dia pode ser maior ou menor.',
  },
};

export const Escondido: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Com "Esconder valores" ligado: quatro pontos, sempre os mesmos, para o tamanho do texto não dizer o do valor.',
      },
    },
  },
  decorators: [moduleMetadata({ providers: [{ provide: AMOUNTS_HIDDEN, useValue: signal(true) }] })],
  args: { support: '' },
};

export const EscondidoComNota: Story = {
  name: 'Escondido, com nota',
  decorators: [moduleMetadata({ providers: [{ provide: AMOUNTS_HIDDEN, useValue: signal(true) }] })],
  args: { size: 'hero', approximate: true, note: true, label: 'Se esperar até o vencimento, recebe', support: '' },
};

const card = `
  .card {
    box-sizing: border-box;
    max-inline-size: calc(100vw - var(--space-5) * 2);
    padding: var(--space-6) var(--space-7);
    border: var(--border-width) solid var(--color-border);
    border-radius: var(--radius-card);
    background-color: var(--color-surface);
  }`;

export const DentroDeUmCartao: Story = {
  name: 'Dentro de um cartão',
  parameters: {
    docs: {
      description: {
        story:
          'O número dominante do Detalhe: num cartão com recheio, com sete dígitos e a nota. Em tela estreita ou com a fonte aumentada o número quebra só depois do "R$", e os centavos e o asterisco ficam juntos. Nunca cria rolagem horizontal.',
      },
    },
  },
  args: {
    size: 'hero',
    note: true,
    label: 'Se você resgatar hoje, recebe',
    value: 1234567.89,
    support: '',
  },
  render: (args) => ({
    props: args,
    template: `
      <div class="card">
        <rf-amount [label]="label" [value]="value" [size]="size" [approximate]="approximate" [animate]="animate" [note]="note">{{ support }}</rf-amount>
      </div>`,
    styles: [card],
  }),
};
