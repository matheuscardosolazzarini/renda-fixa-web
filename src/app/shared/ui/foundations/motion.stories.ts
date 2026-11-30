import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfMotionFoundation } from './motion-foundation';

const documentation = `
O catálogo de movimento (DESIGN.md, seção 9): nove animações em CSS, sem biblioteca. **Toda animação e toda transição
ficam dentro de \`motion.allowed\`** (\`prefers-reduced-motion: no-preference\`). Com movimento reduzido sobra o estado de
repouso, e nada fica invisível esperando animação.

Use o botão "Repetir as animações" para ver as de entrada de novo. Para testar o movimento reduzido, ligue a opção
"Reduzir movimento" nas configurações do sistema ou do navegador: todas as amostras ficam paradas.
`;

const meta: Meta = {
  title: 'Fundamentos/Movimento',
  component: RfMotionFoundation,
  decorators: [moduleMetadata({ imports: [RfMotionFoundation] })],
  parameters: { layout: 'padded', docs: { description: { component: documentation } }, controls: { disable: true } },
  render: () => ({ template: `<rf-motion-foundation />` }),
};

export default meta;
type Story = StoryObj;

export const Catalogo: Story = { name: 'Catálogo' };
