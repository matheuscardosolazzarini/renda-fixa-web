import { Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfCheckbox } from './rf-checkbox';

interface CheckboxArgs {
  label: string;
  checked: boolean;
}

@Component({
  selector: 'rf-checkbox-form-story',
  imports: [FormField, RfCheckbox],
  template: `<rf-checkbox
    label="Registrar tamb&#233;m o primeiro dep&#243;sito"
    [formField]="depositForm.firstDeposit"
  />`,
})
class CheckboxFormStory {
  readonly model = signal({ firstDeposit: true });
  readonly depositForm = form(this.model);
}

const documentation = `
Caixa de marcação nativa com rótulo clicável, para formulários.

- **\`variant="switch"\`:** interruptor, para o que vale na hora, sem enviar nada ("Esconder valores", no painel da Conta). É a
  mesma caixa nativa, com \`role="switch"\`. A linha inteira é clicável: rótulo à esquerda, controle à direita. O estado se lê
  pela posição do botão, não só pela cor, também em cores forçadas.
- **\`describedBy\`:** \`id\` do texto que explica o controle, lido depois do rótulo.

## Teclado

Tab chega ao controle e Espaço troca o estado.
`;

const switchStage = '.stage { inline-size: calc(var(--space-10) * 5); max-inline-size: 100%; }';

const meta: Meta<CheckboxArgs> = {
  title: 'Componentes/Caixa de marcacao',
  component: RfCheckbox,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [RfCheckbox, CheckboxFormStory] })],
  parameters: { docs: { description: { component: documentation } } },
  args: { label: 'Registrar também o primeiro depósito', checked: false },
  render: (args) => ({
    props: args,
    template: `<rf-checkbox [label]="label" [(checked)]="checked" />`,
  }),
};

export default meta;
type Story = StoryObj<CheckboxArgs>;

export const Desmarcado: Story = { name: 'Desmarcado' };

export const Marcado: Story = { name: 'Marcado', args: { checked: true } };

export const Foco: Story = {
  name: 'Foco',
  play: ({ canvasElement }) => {
    canvasElement.querySelector<HTMLInputElement>('input[type="checkbox"]')?.focus();
  },
};

export const LigadoAFormulario: Story = {
  name: 'Ligado a um formulario',
  render: () => ({ template: '<rf-checkbox-form-story />' }),
};

const switchRender: Story['render'] = (args) => ({
  props: args,
  template: `<div class="stage"><rf-checkbox variant="switch" [label]="label" [(checked)]="checked" /></div>`,
  styles: [switchStage],
});

export const InterruptorDesligado: Story = {
  name: 'Interruptor desligado',
  args: { label: 'Esconder valores' },
  render: switchRender,
};

export const InterruptorLigado: Story = {
  name: 'Interruptor ligado',
  args: { label: 'Esconder valores', checked: true },
  render: switchRender,
};

export const InterruptorComDescricao: Story = {
  name: 'Interruptor com descrição',
  args: { label: 'Esconder valores', checked: true },
  render: (args) => ({
    props: args,
    template: `
      <div class="stage">
        <rf-checkbox variant="switch" describedBy="nota" [label]="label" [(checked)]="checked" />
        <p id="nota">Este navegador não guardou a escolha. Ela vale só nesta aba, até recarregar.</p>
      </div>`,
    styles: [switchStage],
  }),
};
