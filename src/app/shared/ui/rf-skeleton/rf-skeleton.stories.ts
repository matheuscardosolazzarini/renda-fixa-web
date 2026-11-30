import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfSkeleton, type SkeletonShape } from './rf-skeleton';

interface SkeletonArgs {
  shape: SkeletonShape;
}

const documentation = `
Esqueleto de carregamento no formato da tela, com brilho lento (1,4s), para nada pular de lugar quando os dados
chegam. O esqueleto em si é só forma: tem \`aria-hidden="true"\` e o leitor de tela não o percebe.

**Padrão de uso:** o contêiner da região que carrega recebe \`aria-busy="true"\`, e um texto "Carregando" só para
leitor (\`cdk-visually-hidden\`) avisa que há algo a caminho (o \`aria-busy\` sozinho quase não é anunciado). Quando os
dados chegam, o contêiner perde o \`aria-busy\` e o texto some junto com os esqueletos. Veja a história "Padrão de
contêiner".

\`\`\`html
<section aria-busy="true">
  <span class="cdk-visually-hidden">Carregando</span>
  <rf-skeleton shape="line" />
  <rf-skeleton shape="block" />
</section>
\`\`\`

A largura segue o contêiner; a altura vem do formato (\`line\`, \`block\`, \`card\`). Com \`prefers-reduced-motion: reduce\`
o brilho não roda e fica a cor de repouso do trilho.

## Teclado

O esqueleto não é interativo: não entra na ordem do Tab e não responde a nenhuma tecla. Quem usa teclado ou leitor de
tela encontra só o texto "Carregando" do contêiner.
`;

const stage = '.stage { inline-size: calc(var(--space-10) * 6); max-inline-size: calc(100vw - var(--space-8)); }';

const meta: Meta<SkeletonArgs> = {
  title: 'Componentes/Esqueleto',
  component: RfSkeleton,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [RfSkeleton] })],
  parameters: { docs: { description: { component: documentation } } },
  args: { shape: 'line' },
  argTypes: {
    shape: {
      control: 'inline-radio',
      options: ['line', 'block', 'card'],
      description: 'Formato: uma linha de texto, um bloco (gráfico, imagem) ou um cartão inteiro.',
      table: { type: { summary: "'line' | 'block' | 'card'" }, defaultValue: { summary: 'line' } },
    },
  },
  render: (args) => ({
    props: args,
    template: `<div class="stage"><rf-skeleton [shape]="shape" /></div>`,
    styles: [stage],
  }),
};

export default meta;
type Story = StoryObj<SkeletonArgs>;

export const Linha: Story = {};

export const Bloco: Story = { args: { shape: 'block' } };

export const Cartao: Story = { name: 'Cartão', args: { shape: 'card' } };

export const PadraoDeConteiner: Story = {
  name: 'Padrão de contêiner',
  parameters: { controls: { disable: true } },
  render: () => ({
    template: `
      <section class="stage region" aria-busy="true" aria-label="Seus investimentos">
        <span class="cdk-visually-hidden">Carregando</span>
        <rf-skeleton shape="line" />
        <rf-skeleton shape="block" />
        <rf-skeleton shape="card" />
      </section>`,
    styles: [stage, '.region { display: grid; gap: var(--space-3); }'],
  }),
};
