import { Component, signal } from '@angular/core';
import { FormField, form, required, schema } from '@angular/forms/signals';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfChoice, type ChoiceMode, type ChoiceOption, type ChoiceSelection } from './rf-choice';

interface ChoiceArgs {
  mode: ChoiceMode;
  selection: ChoiceSelection;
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
Grupo de opções, em três formas.

- **\`cards\`:** escolha única, em cartões (o tipo do investimento, como ele rende). É um \`<fieldset>\` com \`<legend>\` e
  **rádios nativos**, todos com o mesmo \`name\`. O rádio fica escondido só para o olho (\`cdk-visually-hidden\`, nunca
  \`display: none\`, que o tiraria do Tab); o cartão inteiro é o rótulo clicável. O nome acessível é só o rótulo, e a
  \`description\` chega ao leitor por \`aria-describedby\`. Escolhido: borda de acento **e** ícone de marcado.
- **\`pills\`:** filtros que se ligam e desligam ("Sem Imposto de Renda"). É um \`role="group"\` com \`aria-labelledby\` e um
  \`<button type="button" aria-pressed>\` por opção; **várias podem ficar ligadas**. Ligada: borda de acento **e** ícone de
  marcado. Altura de toque de 44px.
- **\`pills\` com \`selection="single"\`:** escolha única com a aparência de pílula (o período da tela de CDI e inflação:
  "12 meses", "Este ano"). É um \`<fieldset>\` com \`<legend>\` e **rádios nativos** com o mesmo \`name\`, escondidos só para o
  olho, como nos cartões; a pílula inteira é o rótulo clicável. Ligada: borda de acento **e** ícone de marcado. Clicar na
  ligada **não a desliga**. Com um \`value\` que não está nas opções (um período escolhido à mão), **nenhuma fica ligada**.

O valor volta em dois \`model()\`: \`value\` nos cartões e nas pílulas de escolha única (\`null\` sem escolha) e \`values\` nas
pílulas de filtro (a lista dos ligados).

\`\`\`html
<rf-choice mode="cards" legend="Tipo" [options]="kinds" [(value)]="kind" />
<rf-choice mode="pills" legend="Mostrar só" [options]="filters" [(values)]="active" />
<rf-choice mode="pills" selection="single" legend="Período" [options]="periods" [(value)]="period" />
\`\`\`

## Teclado

| Modo | Tecla | O que faz |
|---|---|---|
| Cartões | Tab / Shift + Tab | Entra e sai do grupo: o grupo tem uma parada só, na opção escolhida (ou na primeira, se não há escolha). O anel de foco aparece no cartão. |
| Cartões | ← → ↑ ↓ | Movem a escolha para o cartão vizinho e já o marcam (rádio nativo). |
| Cartões | Espaço | Marca o cartão em foco. |
| Pílulas | Tab / Shift + Tab | Passa por cada pílula, na ordem. |
| Pílulas | Espaço ou Enter | Liga ou desliga a pílula em foco (\`aria-pressed\`). |
| Pílula de escolha única | Tab / Shift + Tab | Entra e sai do grupo: uma parada só, na pílula ligada (ou na primeira, se nenhuma está ligada). O anel de foco aparece na pílula. |
| Pílula de escolha única | ← → ↑ ↓ | Movem a escolha para a pílula vizinha e já a ligam (rádio nativo). |
| Pílula de escolha única | Espaço | Liga a pílula em foco. Numa pílula já ligada, não faz nada: ela não se desliga. |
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

const PERIOD_OPTIONS: readonly ChoiceOption[] = [
  { value: '12-meses', label: '12 meses' },
  { value: 'este-ano', label: 'Este ano' },
];

const meta: Meta<ChoiceArgs> = {
  title: 'Componentes/Escolha',
  component: RfChoice,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [FormField, RfChoice, ChoiceFormStory] })],
  parameters: { docs: { description: { component: documentation } } },
  args: { mode: 'cards', selection: 'multiple', legend: 'Tipo', options: KIND_OPTIONS, value: 'cdb', values: [] },
  argTypes: {
    mode: {
      control: 'inline-radio',
      options: ['cards', 'pills'],
      description: 'Cartões (escolha única, rádios nativos) ou pílulas (filtros com `aria-pressed`).',
      table: { type: { summary: "'cards' | 'pills'" }, defaultValue: { summary: 'cards' } },
    },
    selection: {
      control: 'inline-radio',
      options: ['multiple', 'single'],
      description: 'Só em `pills`: filtros que se ligam e desligam (`multiple`) ou escolha única em rádios (`single`).',
      table: { type: { summary: "'multiple' | 'single'" }, defaultValue: { summary: 'multiple' } },
    },
    legend: {
      control: 'text',
      description: 'Nome do grupo: a `<legend>` dos cartões e das pílulas de escolha única; o rótulo dos filtros.',
    },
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
        <rf-choice
          [mode]="mode"
          [selection]="selection"
          [legend]="legend"
          [options]="options"
          [(value)]="value"
          [(values)]="values"
        />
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

export const PilulaDeEscolhaUnica: Story = {
  name: 'Pílula de escolha única',
  args: { mode: 'pills', selection: 'single', legend: 'Período', options: PERIOD_OPTIONS, value: '12-meses' },
};

export const PilulaDeEscolhaUnicaSemNenhumaLigada: Story = {
  name: 'Pílula de escolha única, nenhuma ligada',
  args: { mode: 'pills', selection: 'single', legend: 'Período', options: PERIOD_OPTIONS, value: null },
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
