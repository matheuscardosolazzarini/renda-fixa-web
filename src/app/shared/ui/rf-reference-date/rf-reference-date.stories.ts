import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfReferenceDate } from './rf-reference-date';

interface ReferenceDateArgs {
  value: string | null;
  showLatest: boolean;
}

const documentation = `
Seletor da data de referência (UI-08, J-02): "Ver os valores em outra data". Burro: recebe a data em uso e devolve o
pedido de troca. Quem navega, muda o \`?data=\` e pede os valores é a página.

\`\`\`html
<rf-reference-date [value]="usedDate()" [showLatest]="hasDateInUrl()" (apply)="goTo($event)" (latest)="clear()" />
\`\`\`

- **Entradas:** \`value\` (\`aaaa-mm-dd\` ou \`null\`, a data em uso) e \`showLatest\` (mostra "Ver os valores mais recentes").
- **Saídas:** \`apply\` (a data escolhida, \`aaaa-mm-dd\`) e \`latest\` (voltar aos valores mais recentes).
- **A data só é aplicada pelo botão "Ver valores" ou pelo Enter** (envio do formulário nativo), nunca a cada tecla: o
  \`<input type="date">\` do Chromium dispara \`change\` a cada ano parcial digitado. Campo vazio ou incompleto, ou a mesma
  data em uso, não emite \`apply\`.
- **"Ver os valores mais recentes"** é um botão em forma de link, só com \`showLatest\`. Ao ativá-lo o foco já vai ao campo
  de data (o botão some em seguida, e o foco não se perde). O método \`focus()\` leva o foco ao campo quando a página
  precisar.
- A data é sempre texto (\`aaaa-mm-dd\`), nunca \`Date\` (D-07). O campo é o \`rf-field\` com \`<input type="date">\` nativo.
- O seletor fica fora dos ramos de estado da página (carregando, dados, erro): o mesmo elemento o tempo todo, para a troca
  de data não destruir o campo nem tirar o foco dele.

## Teclado

| Tecla | O que faz |
|---|---|
| Tab / Shift + Tab | Percorre o campo de data, "Ver valores" e, quando aparece, "Ver os valores mais recentes". |
| Dígitos, ↑ e ↓ | No campo, escrevem e mudam o dia, o mês ou o ano do trecho em foco; ← e → trocam de trecho. **Não aplicam a data.** |
| Enter | No campo de data, aplica a data (envia o formulário). No botão, ativa-o. |
| Espaço | Ativa o botão em foco. |
`;

const stage = '.stage { inline-size: calc(var(--space-10) * 8); max-inline-size: calc(100vw - var(--space-8)); }';

const meta: Meta<ReferenceDateArgs> = {
  title: 'Componentes/Seletor de data',
  component: RfReferenceDate,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [RfReferenceDate] })],
  parameters: { docs: { description: { component: documentation } } },
  args: { value: '2026-11-30', showLatest: false },
  argTypes: {
    value: {
      control: 'text',
      description: 'A data em uso (`aaaa-mm-dd`), ou `null` com a data padrão da API.',
      table: { type: { summary: 'string | null' } },
    },
    showLatest: {
      control: 'boolean',
      description: 'Mostra "Ver os valores mais recentes". Use só quando a URL tem uma data escolhida.',
      table: { type: { summary: 'boolean' }, defaultValue: { summary: 'false' } },
    },
  },
  // Faz o papel da página: aplicar troca a data em uso e passa a mostrar "mais recentes"; este volta à data de hoje.
  render: (args) => ({
    props: args,
    template: `
      <div class="stage">
        <rf-reference-date
          [value]="value"
          [showLatest]="showLatest"
          (apply)="value = $event; showLatest = true"
          (latest)="value = '2026-11-30'; showLatest = false"
        />
      </div>`,
    styles: [stage],
  }),
};

export default meta;
type Story = StoryObj<ReferenceDateArgs>;

export const DataDeHoje: Story = { name: 'Data de hoje' };

export const DataEscolhida: Story = {
  name: 'Data escolhida',
  args: { value: '2026-10-30', showLatest: true },
};

export const SemData: Story = {
  name: 'Sem data',
  args: { value: null },
};
