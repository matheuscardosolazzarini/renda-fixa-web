import { signal } from '@angular/core';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { AMOUNTS_HIDDEN } from '../../format/amounts-hidden';
import { RfMoney } from './rf-money';

interface MoneyArgs {
  value: number | null;
  unsigned: boolean;
}

const documentation = `
Valor em reais dentro de um texto: numa frase, numa célula de tabela, numa lista. À mostra é só o texto formatado, com a letra
de quem está em volta. Para o número grande da tela use o \`rf-amount\`.

- **"Esconder valores" (UI-19):** o número vira quatro pontos, sempre os mesmos, e o leitor de tela ouve "valor escondido". O
  sinal do negativo fica. O número não existe em lugar nenhum da página enquanto está escondido.
- **\`unsigned\`:** tira o sinal, para a frase que já diz "perdeu".
- **\`value\` nulo:** não escreve nada, escondido ou não.

Todo valor em reais da pessoa passa por aqui, pelo \`rf-amount\` ou pelo \`rf-composition-bar\`: o pipe \`rfCurrency\` direto num
template não sabe esconder.

## Teclado

O valor não é interativo: não entra na ordem do Tab.
`;

const meta: Meta<MoneyArgs> = {
  title: 'Componentes/Valor no texto',
  component: RfMoney,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [RfMoney] })],
  parameters: { docs: { description: { component: documentation } } },
  args: { value: 3713.12, unsigned: false },
  argTypes: {
    value: {
      control: 'number',
      description: 'Valor da API. Nulo não escreve nada.',
      table: { type: { summary: 'number | null | undefined' } },
    },
    unsigned: {
      control: 'boolean',
      description: 'Sem o sinal do negativo, para a frase que já diz "perdeu".',
      table: { type: { summary: 'boolean' }, defaultValue: { summary: 'false' } },
    },
  },
  render: (args) => ({
    props: args,
    template: `<p>Neste investimento: <rf-money [value]="value" [unsigned]="unsigned" />, já sem o imposto.</p>`,
  }),
};

export default meta;
type Story = StoryObj<MoneyArgs>;

export const NumaFrase: Story = { name: 'Numa frase' };

export const Negativo: Story = { args: { value: -85.39 } };

export const Escondido: Story = {
  decorators: [moduleMetadata({ providers: [{ provide: AMOUNTS_HIDDEN, useValue: signal(true) }] })],
};

export const NegativoEscondido: Story = {
  name: 'Negativo escondido',
  args: { value: -85.39 },
  decorators: [moduleMetadata({ providers: [{ provide: AMOUNTS_HIDDEN, useValue: signal(true) }] })],
};
