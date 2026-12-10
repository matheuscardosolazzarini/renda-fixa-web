import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { type Meta, type StoryObj } from '@storybook/angular';
import { RfButton } from '../rf-button/rf-button';
import { RfConfirm } from './rf-confirm-dialog';

@Component({
  selector: 'rf-confirm-dialog-story',
  imports: [RfButton],
  template: '<button rf-button type="button" (click)="open()">Abrir confirmação</button>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ConfirmDialogStory {
  private readonly confirm = inject(RfConfirm);
  /** O nome do investimento que o título do diálogo repete. */
  readonly name = input('Reserva de emergência');

  protected open(): void {
    this.confirm
      .open({
        title: `Excluir ${this.name()}?`,
        message:
          'O investimento sai da sua lista. Não dá para desfazer. Só é possível excluir um investimento sem depósitos.',
        confirmLabel: 'Excluir investimento',
        cancelLabel: 'Cancelar',
      })
      .subscribe();
  }
}

const meta: Meta<ConfirmDialogStory> = {
  title: 'Componentes/Diálogo de confirmação',
  component: ConfirmDialogStory,
  parameters: { layout: 'centered' },
};

export default meta;
type Story = StoryObj<ConfirmDialogStory>;

export const Aberto: Story = { name: 'Aberto' };

// QA-W4-04: o nome mais longo que a API aceita (120 caracteres), sem espaço: o texto quebra dentro do diálogo.
export const NomeLongo: Story = { name: 'Nome longo', args: { name: 'x'.repeat(120) } };
