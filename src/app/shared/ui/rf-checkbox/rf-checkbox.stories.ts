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

const meta: Meta<CheckboxArgs> = {
  title: 'Componentes/Caixa de marcacao',
  component: RfCheckbox,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [RfCheckbox, CheckboxFormStory] })],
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
