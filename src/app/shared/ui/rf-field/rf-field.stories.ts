import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfField, RfFieldAction, RfFieldControl } from './rf-field';

interface FieldArgs {
  label: string;
  hint: string;
  error: string;
  prefix: string;
  suffix: string;
  unitLabel: string;
}

const documentation = `
Moldura de um campo de formulário: rótulo em cima, o controle nativo no meio (projetado e marcado com
\`rfFieldControl\`), dica ou erro embaixo, prefixo ("R$") e sufixo ("%") dentro da borda. O controle segue sendo o
\`<input>\` ou o \`<select>\` do navegador; o campo só liga os textos a ele.

\`\`\`html
<rf-field label="Quanto você depositou" prefix="R$" unitLabel=", em reais" hint="Use vírgula para os centavos.">
  <input rfFieldControl type="text" inputmode="decimal" autocomplete="off" />
</rf-field>
\`\`\`

- **Rótulo:** \`<label for>\` ligado ao controle (o \`id\` é gerado, ou o que o controle já tiver). \`unitLabel\` acrescenta um
  texto **só para leitor de tela** ao rótulo, para o prefixo escondido não fazer falta: "Quanto você depositou, em reais".
- **Dica e erro:** os ids entram no \`aria-describedby\` do controle, **depois** do que ele já tiver (nada é
  sobrescrito). Isso vale para um \`aria-describedby\` escrito no template; um \`[attr.aria-describedby]\` dinâmico no
  mesmo elemento disputa o atributo com o campo.
- **Erro:** \`aria-invalid="true"\`, borda em \`--color-negative\` (a borda do aviso de erro não chega a 3:1) e a mensagem
  logo abaixo, com a cor e o texto juntos. Mensagem no tom da seção 7.2: o que aconteceu e o que fazer.
- **Prefixo e sufixo:** visíveis, com \`aria-hidden\`. Clicar neles leva o foco ao controle.
- **Dinheiro e percentual:** use \`type="text" inputmode="decimal"\`, **nunca** \`type="number"\`, que recusa "1.234,56".
  A conversão do texto para o valor da API é da W4.
- **Data:** \`<input type="date">\` nativo, com \`color-scheme: dark\` para o seletor do navegador sair escuro.
- **Select:** \`<select>\` nativo, com as opções do próprio navegador.
- **Botão no fim do campo:** \`<button rfFieldAction type="button">\`, dentro da moldura, com a altura de toque e foco
  próprio, sem encobrir o texto. Usado no "Mostrar senha": o texto do botão é curto e o nome acessível diz do que se
  trata. Cancele o \`mousedown\` para o clique não tirar o foco do campo.

## Teclado

| Tecla | O que faz |
|---|---|
| Tab / Shift + Tab | Entra e sai do controle. O anel de foco de 2px aparece na moldura inteira, não só no controle. |
| Digitar | Escreve no campo de texto. No de data, as setas ↑ e ↓ mudam o dia, o mês ou o ano do trecho em foco, e ← e → trocam de trecho. |
| ↑ / ↓ | No select, mudam a opção; Espaço ou Alt + ↓ abrem a lista. |

O rótulo é clicável (leva o foco ao controle) e o prefixo e o sufixo também. O prefixo e o sufixo não entram no Tab. O
botão do fim do campo entra no Tab, depois do controle, e responde a Enter e Espaço.
`;

const stage = '.stage { inline-size: calc(var(--space-10) * 6); max-inline-size: calc(100vw - var(--space-8)); }';

const frame = (control: string): string => `
  <div class="stage">
    <rf-field [label]="label" [hint]="hint" [error]="error" [prefix]="prefix" [suffix]="suffix" [unitLabel]="unitLabel">
      ${control}
    </rf-field>
  </div>`;

const meta: Meta<FieldArgs> = {
  title: 'Componentes/Campo',
  component: RfField,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [RfField, RfFieldAction, RfFieldControl] })],
  parameters: { docs: { description: { component: documentation } } },
  args: {
    label: 'Como você quer chamar este investimento',
    hint: '',
    error: '',
    prefix: '',
    suffix: '',
    unitLabel: '',
  },
  argTypes: {
    label: { control: 'text', description: 'Rótulo visível, ligado ao controle por `for` e `id`.' },
    hint: {
      control: 'text',
      description: 'Texto de apoio abaixo do campo. Entra no `aria-describedby`.',
      table: { type: { summary: 'string | null' } },
    },
    error: {
      control: 'text',
      description: 'Mensagem de erro. Com texto: `aria-invalid`, borda coral e mensagem abaixo.',
      table: { type: { summary: 'string | null' } },
    },
    prefix: {
      control: 'text',
      description: 'Texto visível antes do controle, por exemplo "R$". Escondido do leitor de tela.',
      table: { type: { summary: 'string | null' } },
    },
    suffix: {
      control: 'text',
      description: 'Texto visível depois do controle, por exemplo "%". Escondido do leitor de tela.',
      table: { type: { summary: 'string | null' } },
    },
    unitLabel: {
      control: 'text',
      description: 'Texto só para leitor de tela, acrescentado ao rótulo (", em reais").',
      table: { type: { summary: 'string | null' } },
    },
  },
  render: (args) => ({
    props: args,
    template: frame('<input rfFieldControl type="text" autocomplete="off" />'),
    styles: [stage],
  }),
};

export default meta;
type Story = StoryObj<FieldArgs>;

export const Texto: Story = {};

export const Dinheiro: Story = {
  args: { label: 'Quanto você depositou', prefix: 'R$', unitLabel: ', em reais' },
  render: (args) => ({
    props: args,
    template: frame('<input rfFieldControl type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" />'),
    styles: [stage],
  }),
};

export const Percentual: Story = {
  args: { label: 'Quanto do CDI ele rende', suffix: '%', unitLabel: ', em porcentagem do CDI' },
  render: (args) => ({
    props: args,
    template: frame('<input rfFieldControl type="text" inputmode="decimal" autocomplete="off" placeholder="100" />'),
    styles: [stage],
  }),
};

export const Data: Story = {
  args: { label: 'Data do depósito' },
  render: (args) => ({
    props: args,
    template: frame('<input rfFieldControl type="date" value="2026-10-15" />'),
    styles: [stage],
  }),
};

export const Selecao: Story = {
  name: 'Select',
  args: { label: 'Como ele rende' },
  render: (args) => ({
    props: args,
    template: frame(`
      <select rfFieldControl>
        <option value="cdi">Uma porcentagem do CDI</option>
        <option value="ipca">Inflação mais uma taxa</option>
        <option value="pre">Taxa fixa ao ano</option>
      </select>`),
    styles: [stage],
  }),
};

export const ComDica: Story = {
  name: 'Com dica',
  args: {
    label: 'Quanto você depositou',
    prefix: 'R$',
    unitLabel: ', em reais',
    hint: 'Use vírgula para os centavos.',
  },
  render: (args) => ({
    props: args,
    template: frame('<input rfFieldControl type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" />'),
    styles: [stage],
  }),
};

export const ComErro: Story = {
  name: 'Com erro',
  args: {
    label: 'Quanto você depositou',
    prefix: 'R$',
    unitLabel: ', em reais',
    hint: 'Use vírgula para os centavos.',
    error: 'O valor precisa ser maior que zero. Confira e tente de novo.',
  },
  render: (args) => ({
    props: args,
    template: frame('<input rfFieldControl type="text" inputmode="decimal" autocomplete="off" value="0,00" />'),
    styles: [stage],
  }),
};

export const ComBotao: Story = {
  name: 'Com botão (Mostrar senha)',
  args: { label: 'Senha', hint: 'Pelo menos 15 caracteres. Uma frase que só você conhece funciona bem.' },
  render: (args) => ({
    props: { ...args, revealed: false },
    template: frame(`
      <input rfFieldControl [type]="revealed ? 'text' : 'password'" autocomplete="off" spellcheck="false" value="uma frase que só eu conheço" />
      <button
        rfFieldAction
        type="button"
        [attr.aria-label]="revealed ? 'Ocultar senha' : 'Mostrar senha'"
        (mousedown)="$event.preventDefault()"
        (click)="revealed = !revealed"
      >
        {{ revealed ? 'Ocultar' : 'Mostrar' }}
      </button>`),
    styles: [stage],
  }),
};
