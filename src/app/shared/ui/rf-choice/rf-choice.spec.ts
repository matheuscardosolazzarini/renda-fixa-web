import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form, required, schema } from '@angular/forms/signals';
import { RfChoice, type ChoiceOption } from './rf-choice';

const KIND_OPTIONS: readonly ChoiceOption[] = [
  { value: 'cdb', label: 'CDB', description: 'Emitido por um banco, com o Fundo Garantidor.' },
  { value: 'lci', label: 'LCI', description: 'Ligado ao crédito imobiliário, sem Imposto de Renda.' },
  { value: 'tesouro', label: 'Tesouro Direto' },
];

const FILTER_OPTIONS: readonly ChoiceOption[] = [
  { value: 'sem-ir', label: 'Sem Imposto de Renda' },
  { value: 'inflacao', label: 'Protege da inflação' },
];

@Component({
  selector: 'rf-choice-cards-host',
  imports: [RfChoice],
  template: `<rf-choice mode="cards" legend="Tipo do investimento" [options]="options" [(value)]="selected" />`,
})
class CardsHost {
  readonly options = KIND_OPTIONS;
  readonly selected = signal<string | null>('cdb');
}

@Component({
  selector: 'rf-choice-pills-host',
  imports: [RfChoice],
  template: `<rf-choice mode="pills" legend="Mostrar só" [options]="options" [(values)]="selected" />`,
})
class PillsHost {
  readonly options = FILTER_OPTIONS;
  readonly selected = signal<string[]>([]);
}

@Component({
  selector: 'rf-choice-form-host',
  imports: [FormField, RfChoice],
  template: `<rf-choice [formField]="investmentForm.kind" legend="Tipo" [options]="options" />`,
})
class FormHost {
  readonly options = KIND_OPTIONS;
  readonly model = signal<{ kind: string | null }>({ kind: null });
  readonly investmentForm = form(
    this.model,
    schema((path) => {
      required(path.kind);
    }),
  );
}

describe('RfChoice', () => {
  async function settle(): Promise<void> {
    await TestBed.inject(ApplicationRef).whenStable();
  }

  describe('em cartões', () => {
    async function createCards(): Promise<{ host: CardsHost; root: HTMLElement; radios: HTMLInputElement[] }> {
      const fixture = TestBed.createComponent(CardsHost);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      return {
        host: fixture.componentInstance,
        root,
        radios: Array.from(root.querySelectorAll<HTMLInputElement>('input[type="radio"]')),
      };
    }

    it('usa fieldset, legend e rádios nativos com o mesmo name, um por opção (T-56)', async () => {
      // Arrange / Act
      const { root, radios } = await createCards();

      // Assert
      expect(root.querySelector('fieldset > legend')?.textContent.trim()).toBe('Tipo do investimento');
      expect(radios).toHaveLength(3);
      expect(new Set(radios.map((radio) => radio.name)).size).toBe(1);
      expect(radios[0].name).not.toBe('');
      expect(radios.map((radio) => radio.value)).toEqual(['cdb', 'lci', 'tesouro']);
    });

    it('esconde o rádio só para o olho (cdk-visually-hidden), sem tirá-lo da ordem do Tab', async () => {
      // Arrange / Act
      const { radios } = await createCards();

      // Assert
      for (const radio of radios) {
        expect(radio.classList.contains('cdk-visually-hidden')).toBe(true);
        expect(radio.getAttribute('hidden')).toBeNull();
        expect(radio.tabIndex).not.toBe(-1);
      }
    });

    it('dá o nome acessível só pelo rótulo e liga a descrição por aria-describedby (T-56)', async () => {
      // Arrange / Act
      const { root, radios } = await createCards();

      // Assert
      const label = root.querySelector<HTMLLabelElement>(`label[for="${radios[1].id}"]`);
      const description = root.querySelector(`#${radios[1].getAttribute('aria-describedby') ?? 'ausente'}`);
      expect(label?.textContent.trim()).toBe('LCI');
      expect(description?.textContent.trim()).toBe('Ligado ao crédito imobiliário, sem Imposto de Renda.');
      expect(label?.contains(description)).toBe(false);
      expect(radios[2].hasAttribute('aria-describedby')).toBe(false);
    });

    it('marca o rádio do valor inicial, com a classe e o ícone de marcado só no cartão escolhido', async () => {
      // Arrange / Act
      const { root, radios } = await createCards();

      // Assert
      const cards = Array.from(root.querySelectorAll('.rf-choice__card'));
      expect(radios.map((radio) => radio.checked)).toEqual([true, false, false]);
      expect(cards.map((card) => card.classList.contains('rf-choice__card--checked'))).toEqual([true, false, false]);
      expect(cards.map((card) => card.querySelector('.rf-choice__check') !== null)).toEqual([true, false, false]);
      expect(root.querySelector('.rf-choice__check')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('escolher uma opção atualiza o model() (T-56)', async () => {
      // Arrange
      const { host, radios } = await createCards();

      // Act
      radios[1].click();
      await settle();

      // Assert
      expect(host.selected()).toBe('lci');
      expect(radios.map((radio) => radio.checked)).toEqual([false, true, false]);
    });
  });

  describe('em pílulas', () => {
    async function createPills(): Promise<{ host: PillsHost; root: HTMLElement; buttons: HTMLButtonElement[] }> {
      const fixture = TestBed.createComponent(PillsHost);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      return {
        host: fixture.componentInstance,
        root,
        buttons: Array.from(root.querySelectorAll<HTMLButtonElement>('button')),
      };
    }

    it('tem role="group" com aria-labelledby apontando para a legenda e um botão type="button" por opção (T-57)', async () => {
      // Arrange / Act
      const { root, buttons } = await createPills();

      // Assert
      const group = root.querySelector('[role="group"]');
      const legend = root.querySelector(`#${group?.getAttribute('aria-labelledby') ?? 'ausente'}`);
      expect(legend?.textContent.trim()).toBe('Mostrar só');
      expect(root.querySelector('fieldset')).toBeNull();
      expect(buttons.map((button) => button.textContent.trim())).toEqual([
        'Sem Imposto de Renda',
        'Protege da inflação',
      ]);
      expect(buttons.every((button) => button.type === 'button')).toBe(true);
    });

    it('alterna aria-pressed no clique, mostra o ícone de marcado só na ligada e atualiza o model() (T-57)', async () => {
      // Arrange
      const { host, buttons } = await createPills();
      expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'false']);

      // Act
      buttons[1].click();
      await settle();

      // Assert
      expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
      expect(buttons[1].querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
      expect(buttons[0].querySelector('svg')).toBeNull();
      expect(host.selected()).toEqual(['inflacao']);
    });

    it('aceita várias ligadas e desliga ao clicar de novo', async () => {
      // Arrange
      const { host, buttons } = await createPills();

      // Act
      buttons[0].click();
      await settle();
      buttons[1].click();
      await settle();
      const both = host.selected();
      buttons[0].click();
      await settle();

      // Assert
      expect(both).toEqual(['sem-ir', 'inflacao']);
      expect(host.selected()).toEqual(['inflacao']);
      expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    });
  });

  describe('contrato de formulário', () => {
    it('aponta o erro no fieldset e nos rádios; sem erro, omite os atributos (T-248)', async () => {
      // Arrange
      const fixture = TestBed.createComponent(RfChoice);
      fixture.componentRef.setInput('legend', 'Tipo');
      fixture.componentRef.setInput('options', KIND_OPTIONS);
      fixture.componentRef.setInput('error', 'Escolha uma op\u00e7\u00e3o.');
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;

      // Act
      const fieldset = root.querySelector('fieldset');
      const radios = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
      const error = root.querySelector(`#${fieldset?.getAttribute('aria-describedby') ?? 'missing'}`);

      // Assert
      expect(error?.textContent).toBe('Escolha uma op\u00e7\u00e3o.');
      expect(fieldset?.hasAttribute('aria-describedby')).toBe(true);
      expect(radios.every((radio) => radio.getAttribute('aria-invalid') === 'true')).toBe(true);

      // Arrange
      fixture.componentRef.setInput('error', null);
      await fixture.whenStable();

      // Act
      const clearedFieldset = root.querySelector('fieldset');
      const clearedRadios = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="radio"]'));

      // Assert
      expect(clearedFieldset?.hasAttribute('aria-describedby')).toBe(false);
      expect(clearedRadios.every((radio) => !radio.hasAttribute('aria-invalid'))).toBe(true);
    });

    it('focus() leva ao rádio marcado ou ao primeiro sem escolha (T-249)', async () => {
      // Arrange
      const fixture = TestBed.createComponent(CardsHost);
      await fixture.whenStable();
      const component = fixture.debugElement.children[0].componentInstance as RfChoice;
      const radios = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input'));

      // Act
      component.focus();

      // Assert
      expect(document.activeElement).toBe(radios[0]);

      // Arrange
      component.value.set('lci');
      await fixture.whenStable();

      // Act
      component.focus();

      // Assert
      expect(document.activeElement).toBe(radios[1]);
    });

    it('sincroniza o valor e o touched do form() ao escolher e sair do grupo (T-250)', async () => {
      // Arrange
      const fixture = TestBed.createComponent(FormHost);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      const radio = root.querySelector<HTMLInputElement>('input[value="lci"]');

      // Act
      radio?.click();
      await settle();
      radio?.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }));
      await settle();

      // Assert
      expect(fixture.componentInstance.model().kind).toBe('lci');
      expect(fixture.componentInstance.investmentForm.kind().touched()).toBe(true);
    });
  });
});
