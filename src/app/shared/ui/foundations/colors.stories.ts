import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfColorsFoundation } from './colors-foundation';

const documentation = `
Os dois níveis de cor do design system (DESIGN.md, seção 4). Os componentes só leem os **papéis semânticos**
(\`--color-*\`); cada um aponta para um **primitivo** (\`--palette-*\`). Trocar o tema muda só o arquivo dos semânticos.

A tabela de contraste não está aqui: ela sai de \`npm run check:contrast\` e fica na \`VALIDACAO-W2.md\`.
`;

const meta: Meta = {
  title: 'Fundamentos/Cores',
  component: RfColorsFoundation,
  decorators: [moduleMetadata({ imports: [RfColorsFoundation] })],
  parameters: { layout: 'padded', docs: { description: { component: documentation } }, controls: { disable: true } },
  render: () => ({ template: `<rf-colors-foundation />` }),
};

export default meta;
type Story = StoryObj;

export const Paleta: Story = {};
