import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfTable } from './rf-table';

interface TableArgs {
  captionVisible: boolean;
}

const documentation = `
Tabela de dados que vira cartões no celular. O consumidor escreve a \`<table>\` nativa (com \`<caption>\`, \`<thead>\` e
\`<tbody>\`) e a projeta; o \`rf-table\` só a veste.

\`\`\`html
<rf-table>
  <table>
    <caption>Seus depósitos</caption>
    <thead>
      <tr>
        <th scope="col">Depósito</th>
        <th scope="col" class="rf-table__number">Recebe hoje</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td data-label="Depósito">R$ 10.000,00 <span class="rf-table__detail">em 12/03/2025</span></td>
        <td data-label="Recebe hoje" class="rf-table__number">R$ 10.792,25</td>
      </tr>
    </tbody>
  </table>
</rf-table>
\`\`\`

- **Acima de 640px:** a tabela do artboard \`Detalhe\`. Cabeçalhos \`columnheader\`, números à direita em JetBrains Mono com
  \`tabular-nums\` (classe \`rf-table__number\` na \`<th>\` e na \`<td>\`). Texto corrido dentro de uma célula numérica (a
  segunda linha, classe \`rf-table__detail\`) fica na fonte do corpo: a JetBrains Mono é só do valor.
- **Até 640px:** cada linha vira um cartão. O rótulo visível de cada valor sai do \`data-label\` da \`<td>\`, por CSS
  (\`content: attr(data-label) / ""\`, com texto alternativo vazio): o leitor de tela não o ouve junto com o valor. O cabeçalho
  fica escondido só da vista.
- **Papéis:** como o cartão troca o \`display\`, o Chromium e o WebKit perdem a semântica de tabela. Nesse layout o
  componente escreve \`role="table"\`, \`rowgroup\`, \`row\`, \`columnheader\` e \`cell\` na tabela projetada (e nas
  linhas que chegam depois). Acima de 640px a tabela nativa vale sozinha, sem papel escrito. Um \`role\` que o consumidor
  já tenha escrito é respeitado.
- **\`<caption>\`:** só para leitor de tela por padrão (a página tem o \`<h2>\`). Com \`captionVisible\`, aparece como título.
- **Segunda linha da célula:** \`rf-table__detail\` (data, dica), com \`--negative\` (imposto) e \`--accent\` ("o imposto cai
  para…").

## Teclado

A tabela não é interativa: não entra na ordem do Tab e não responde a nenhuma tecla. Quem usa leitor de tela navega pelas
teclas de tabela do próprio leitor (linha e coluna), tanto na tabela quanto nos cartões.
`;

// Valores do artboard `Detalhe` do canvas.
const rows = `
  <thead>
    <tr>
      <th scope="col">Depósito</th>
      <th scope="col">Imposto de Renda</th>
      <th scope="col" class="rf-table__number">Rendeu</th>
      <th scope="col" class="rf-table__number">Recebe hoje</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td data-label="Depósito">
        <span class="rf-table__value">R$ 10.000,00</span>
        <span class="rf-table__detail">em 12/03/2025</span>
      </td>
      <td data-label="Imposto de Renda">
        17,5%
        <span class="rf-table__detail rf-table__detail--accent">o imposto cai para 15% em 03/03/2027</span>
      </td>
      <td data-label="Rendeu" class="rf-table__number">
        + R$ 960,30
        <span class="rf-table__detail rf-table__detail--negative">− R$ 168,05 de Imposto de Renda</span>
      </td>
      <td data-label="Recebe hoje" class="rf-table__number">R$ 10.792,25</td>
    </tr>
    <tr>
      <td data-label="Depósito">
        <span class="rf-table__value">R$ 5.000,00</span>
        <span class="rf-table__detail">em 06/10/2025</span>
      </td>
      <td data-label="Imposto de Renda">
        17,5%
        <span class="rf-table__detail">o imposto cai para 15% em 27/09/2027</span>
      </td>
      <td data-label="Rendeu" class="rf-table__number">
        + R$ 360,15
        <span class="rf-table__detail rf-table__detail--negative">− R$ 63,03 de Imposto de Renda</span>
      </td>
      <td data-label="Recebe hoje" class="rf-table__number">R$ 5.297,12</td>
    </tr>
  </tbody>`;

const stage = '.stage { inline-size: var(--content-max); max-inline-size: calc(100vw - var(--space-8)); }';

const meta: Meta<TableArgs> = {
  title: 'Componentes/Tabela',
  component: RfTable,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [RfTable] })],
  parameters: { docs: { description: { component: documentation } } },
  args: { captionVisible: false },
  argTypes: {
    captionVisible: {
      control: 'boolean',
      description: 'O `<caption>` aparece como título. Falso: só o leitor de tela o lê.',
      table: { type: { summary: 'boolean' }, defaultValue: { summary: 'false' } },
    },
  },
  render: (args) => ({
    props: args,
    template: `
      <div class="stage">
        <rf-table [captionVisible]="captionVisible">
          <table>
            <caption>Seus depósitos</caption>
            ${rows}
          </table>
        </rf-table>
      </div>`,
    styles: [stage],
  }),
};

export default meta;
type Story = StoryObj<TableArgs>;

export const Depositos: Story = { name: 'Depósitos' };

export const TituloVisivel: Story = {
  name: 'Título visível',
  args: { captionVisible: true },
};

// Até 640px as linhas viram cartões, e a media query olha a janela. O Storybook estreita a janela pelo seletor de
// viewport; fora dele (o iframe isolado), o tamanho vem da janela do navegador.
export const Celular: Story = {
  tags: ['!autodocs'],
  globals: { viewport: { value: 'celular', isRotated: false } },
  parameters: {
    layout: 'padded',
    viewport: {
      options: {
        celular: { name: 'Celular (390px)', styles: { width: '390px', height: '844px' }, type: 'mobile' },
      },
    },
  },
};
