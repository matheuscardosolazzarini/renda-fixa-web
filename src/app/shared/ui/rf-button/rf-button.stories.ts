import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { expect, within } from 'storybook/test';
import { RfButton, type ButtonVariant } from './rf-button';

interface ButtonArgs {
  variant: ButtonVariant;
  loading: boolean;
  disabled: boolean;
  label: string;
}

const documentation = `
Botão do design system. É um atributo aplicado ao \`<button>\` ou ao \`<a>\` nativo (\`<button rf-button>\`,
\`<a rf-button href="…">\`), que continua sendo o elemento da página: o navegador cuida do foco, do envio de formulário
e da navegação.

- **Primário:** a ação principal da tela (uma por tela). Afunda 3% ao pressionar e solta um pulso branco ao soltar.
- **Secundário:** ação de apoio. Mesmo afundar, com pulso gelo.
- **Link:** ação que leva a outro lugar. Sem pulso. Solto, mantém a altura de toque de 44px; dentro de uma frase, use
  \`inline\` (exceção de alvo em linha do WCAG 2.5.8).
- **Perigo (\`danger\`):** sair da conta. Texto coral e borda discreta. No hover (só com ponteiro que paira), no foco pelo
  teclado e ao pressionar, o fundo coral atravessa da esquerda para a direita e o texto fica escuro. Afunda e solta o pulso
  do primário. Alinhamento e largura são de quem usa.
- **Carregando (\`loading\`):** mantém o rótulo, acrescenta "Carregando" só para leitor de tela e continua focável
  (\`aria-disabled\`, não \`disabled\`). O clique é barrado na fase de captura, então o \`(click)\` do consumidor, o envio
  do formulário e o \`routerLink\` não rodam.
- **Desabilitado:** \`disabled\` nativo no \`<button>\`; sai da ordem do Tab.

O hover de todas as variantes só existe onde o ponteiro paira: no toque nada fica preso. Em carregamento, a variante de
perigo volta às cores de repouso, mesmo com o foco ou o mouse em cima.

Com \`prefers-reduced-motion: reduce\`, nenhum movimento roda (nem o afundar, nem o pulso, nem o fundo que atravessa: a
cor troca na hora).

## Teclado

| Tecla | O que faz |
|---|---|
| Tab / Shift + Tab | Entra e sai do botão, na ordem da página. O anel de foco tem 2px e, no primário e no perigo, 3px de afastamento. |
| Enter | Ativa o botão e o link. |
| Espaço | Ativa o botão (o link nativo não responde a Espaço). |

Em carregamento o botão continua no Tab, e Enter e Espaço não fazem nada. Desabilitado, o botão não recebe foco.
`;

const meta: Meta<ButtonArgs> = {
  title: 'Componentes/Botão',
  component: RfButton,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [RfButton] })],
  parameters: { docs: { description: { component: documentation } } },
  args: { variant: 'primary', loading: false, disabled: false, label: 'Cadastrar investimento' },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['primary', 'secondary', 'link', 'danger'],
      description: 'Aparência do botão.',
      table: {
        type: { summary: "'primary' | 'secondary' | 'link' | 'danger'" },
        defaultValue: { summary: 'primary' },
      },
    },
    loading: {
      control: 'boolean',
      description: 'Ação em andamento: anuncia "Carregando" e barra o clique, sem tirar o foco.',
      table: { type: { summary: 'boolean' }, defaultValue: { summary: 'false' } },
    },
    disabled: {
      control: 'boolean',
      description: 'Atributo `disabled` nativo do `<button>` (não é entrada do componente).',
      table: { type: { summary: 'boolean' }, defaultValue: { summary: 'false' } },
    },
    label: { control: 'text', description: 'Rótulo (conteúdo projetado). Um verbo: "Registrar depósito".' },
  },
  render: (args) => ({
    props: args,
    template: `<button rf-button type="button" [variant]="variant" [loading]="loading" [disabled]="disabled">{{ label }}</button>`,
  }),
};

export default meta;
type Story = StoryObj<ButtonArgs>;

export const Primario: Story = { name: 'Primário' };

export const Secundario: Story = { name: 'Secundário', args: { variant: 'secondary', label: 'Ver detalhes' } };

export const Link: Story = { args: { variant: 'link', label: 'Como calculamos' } };

export const Perigo: Story = { args: { variant: 'danger', label: 'Sair' } };

export const Foco: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Anel de foco de 2px em `--color-focus`, com 3px de afastamento no primário, que já é gelo, e no perigo, que fica coral. A história foca o botão por script, como o Tab faria. Na página de documentação o foco não fica: abra a história isolada, ou use Tab, para ver o anel.',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button');
    button.focus();
    await expect(button).toHaveFocus();
  },
};

export const Pressionado: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'O estado pressionado só existe enquanto o ponteiro está apertado, e o navegador não deixa um script mantê-lo (`:active` não vem de evento sintético). Por isso a história mostra o repouso: pressione e segure o botão para ver o afundar de 3% e a cor do pressionado. A amostra "Afundar ao pressionar", na página Movimento, mostra o mesmo efeito.',
      },
    },
  },
};

export const Carregando: Story = { args: { loading: true, label: 'Salvando' } };

export const PerigoCarregando: Story = {
  name: 'Perigo carregando',
  args: { variant: 'danger', loading: true, label: 'Sair' },
  parameters: {
    docs: {
      description: {
        story:
          'Saindo: cores de repouso, sem o fundo coral, com o anel antes do texto. O hover e o foco não mudam as cores.',
      },
    },
  },
};

export const Desabilitado: Story = { args: { disabled: true } };

export const LinkEmFrase: Story = {
  name: 'Link em frase',
  parameters: { controls: { disable: true } },
  render: () => ({
    template: `<p class="stage">O imposto cai com o tempo. <a rf-button variant="link" inline href="#como-calculamos">Veja como calculamos</a> o valor de hoje.</p>`,
    styles: ['.stage { max-inline-size: calc(var(--space-10) * 6); margin: 0; }'],
  }),
};

export const ComoAncora: Story = {
  name: 'Âncora',
  parameters: { controls: { disable: true } },
  render: () => ({
    template: `<a rf-button href="#investimentos">Ver meus investimentos</a>`,
  }),
};

export const AncoraCarregando: Story = {
  name: 'Âncora carregando',
  parameters: {
    controls: { disable: true },
    docs: {
      description: {
        story:
          'A âncora em carregamento segue focável e não abre o destino por nenhum caminho: clique, clique do meio, Ctrl ou Shift + clique.',
      },
    },
  },
  render: () => ({
    template: `<a rf-button loading href="#investimentos">Ver meus investimentos</a>`,
  }),
};
