import { Component, signal } from '@angular/core';
import { FormField, form, required, schema } from '@angular/forms/signals';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfChoice, type ChoiceMode, type ChoiceOption } from './rf-choice';

interface ChoiceArgs {
  mode: ChoiceMode;
  legend: string;
  options: readonly ChoiceOption[];
  value: string | null;
  values: string[];
}

@Component({
  selector: 'rf-choice-form-story',
  imports: [FormField, RfChoice],
  template: `<rf-choice [formField]="investmentForm.kind" legend="Tipo" [options]="options" />`,
})
class ChoiceFormStory {
  readonly options = [
    { value: 'cdb', label: 'CDB' },
    { value: 'lci', label: 'LCI' },
    { value: 'tesouro', label: 'Tesouro' },
  ] as const;
  readonly model = signal<{ kind: string | null }>({ kind: null });
  readonly investmentForm = form(
    this.model,
    schema((path) => {
      required(path.kind);
    }),
  );
}

const documentation = `
Grupo de opções, em dois modos.

- **\`cards\`:** escolha única, em cartões (o tipo do investimento, como ele rende). É um \`<fieldset>\` com \`<legend>\` e
  **rádios nativos**, todos com o mesmo \`name\`. O rádio fica escondido só para o olho (\`cdk-visually-hidden\`, nunca
  \`display: none\`, que o tiraria do Tab); o cartão inteiro é o rótulo clicável. O nome acessível é só o rótulo, e a
  \`description\` chega ao leitor por \`aria-describedby\`. Escolhido: borda de acento **e** ícone de marcado.
- **\`pills\`:** filtros que se ligam e desligam ("Sem Imposto de Renda"). É um \`role="group"\` com \`aria-labelledby\` e um
  \`<button type="button" aria-pressed>\` por opção; **várias podem ficar ligadas**. Ligada: borda de acento **e** ícone de
  marcado. Altura de toque de 44px.

O valor volta em dois \`model()\`, um por modo: \`value\` nos cartões (\`null\` sem escolha) e \`values\` nas pílulas (a lista
dos ligados).

\`\`\`html
<rf-choice mode="cards" legend="Tipo" [options]="kinds" [(value)]="kind" />
<rf-choice mode="pills" legend="Mostrar só" [options]="filters" [(values)]="active" />
\`\`\`

## Teclado

| Modo | Tecla | O que faz |
|---|---|---|
| Cartões | Tab / Shift + Tab | Entra e sai do grupo: o grupo tem uma parada só, na opção escolhida (ou na primeira, se não há escolha). O anel de foco aparece no cartão. |
| Cartões | ← → ↑ ↓ | Movem a escolha para o cartão vizinho e já o marcam (rádio nativo). |
| Cartões | Espaço | Marca o cartão em foco. |
| Pílulas | Tab / Shift + Tab | Passa por cada pílula, na ordem. |
| Pílulas | Espaço ou Enter | Liga ou desliga a pílula em foco (\`aria-pressed\`). |
`;

const stage = '.stage { inline-size: calc(var(--space-10) * 10); max-inline-size: calc(100vw - var(--space-8)); }';

const KIND_OPTIONS: readonly ChoiceOption[] = [
  { value: 'cdb', label: 'CDB' },
  { value: 'lci', label: 'LCI' },
  { value: 'tesouro', label: 'Tesouro' },
];

const KIND_OPTIONS_WITH_DESCRIPTION: readonly ChoiceOption[] = [
  { value: 'cdb', label: 'CDB', description: 'Você empresta ao banco e ele devolve com juros.' },
  { value: 'lci', label: 'LCI', description: 'Ligada ao crédito imobiliário. Sem Imposto de Renda.' },
  { value: 'tesouro', label: 'Tesouro', description: 'Você empresta ao governo federal.' },
];

const FILTER_OPTIONS: readonly ChoiceOption[] = [
  { value: 'sem-ir', label: 'Sem Imposto de Renda' },
  { value: 'inflacao', label: 'Protege da inflação' },
];

const meta: Meta<ChoiceArgs> = {
  title: 'Componentes/Escolha',
  component: RfChoice,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [FormField, RfChoice, ChoiceFormStory] })],
  parameters: { docs: { description: { component: documentation } } },
  args: { mode: 'cards', legend: 'Tipo', options: KIND_OPTIONS, value: 'cdb', values: [] },
  argTypes: {
    mode: {
      control: 'inline-radio',
      options: ['cards', 'pills'],
      description: 'Cartões (escolha única, rádios nativos) ou pílulas (filtros com `aria-pressed`).',
      table: { type: { summary: "'cards' | 'pills'" }, defaultValue: { summary: 'cards' } },
    },
    legend: { control: 'text', description: 'Nome do grupo: a `<legend>` dos cartões e o rótulo das pílulas.' },
    options: {
      control: 'object',
      description: 'Opções: `{ value, label, description? }`. A `description` só aparece nos cartões.',
      table: { type: { summary: 'ChoiceOption[]' } },
    },
    value: {
      control: 'text',
      description: '`model()` dos cartões: o `value` da opção escolhida (`null` sem escolha).',
      table: { type: { summary: 'string | null' }, defaultValue: { summary: 'null' } },
    },
    values: {
      control: 'object',
      description: '`model()` das pílulas: os `value` das opções ligadas.',
      table: { type: { summary: 'string[]' }, defaultValue: { summary: '[]' } },
    },
  },
  render: (args) => ({
    props: args,
    template: `
      <div class="stage">
        <rf-choice [mode]="mode" [legend]="legend" [options]="options" [(value)]="value" [(values)]="values" />
      </div>`,
    styles: [stage],
  }),
};

export default meta;
type Story = StoryObj<ChoiceArgs>;

export const Cartoes: Story = { name: 'Cartões' };

export const CartoesComDescricao: Story = {
  name: 'Cartões com descrição',
  args: { options: KIND_OPTIONS_WITH_DESCRIPTION, value: 'lci' },
};

export const Pilulas: Story = {
  name: 'Pílulas',
  args: { mode: 'pills', legend: 'Mostrar só', options: FILTER_OPTIONS, values: [] },
};

export const PilulasComUmaLigada: Story = {
  name: 'Pílulas com uma ligada',
  args: { mode: 'pills', legend: 'Mostrar só', options: FILTER_OPTIONS, values: ['sem-ir'] },
};

export const ComErro: Story = {
  name: 'Com erro',
  args: { value: null },
  render: (args) => ({
    props: args,
    template: `
      <div class="stage">
        <rf-choice [mode]="mode" [legend]="legend" [options]="options" [(value)]="value" error="Escolha uma op&#231;&#227;o." />
      </div>`,
    styles: [stage],
  }),
};

export const LigadoAUmFormulario: Story = {
  name: 'Ligado a um formulario',
  render: () => ({ template: '<rf-choice-form-story />' }),
};
