import { Component, inputBinding, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AMOUNTS_HIDDEN } from '../../format/amounts-hidden';
import { RfMoney } from './rf-money';

const NBSP = String.fromCodePoint(0xa0);

@Component({
  selector: 'rf-money-sentence-host',
  imports: [RfMoney],
  template: `<p>Você colocou <rf-money [value]="1234.56" /> e perdeu <rf-money [value]="-85.39" unsigned />.</p>`,
})
class SentenceHost {}

describe('RfMoney (T-448)', () => {
  function hide(): ReturnType<typeof signal<boolean>> {
    const hidden = signal(true);
    TestBed.configureTestingModule({ providers: [{ provide: AMOUNTS_HIDDEN, useValue: hidden }] });
    return hidden;
  }

  async function render(value: number | null | undefined, unsigned = false): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(RfMoney, {
      bindings: [inputBinding('value', () => value), inputBinding('unsigned', () => unsigned)],
    });
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const seen = (root: HTMLElement): string => root.querySelector('[aria-hidden="true"]')?.textContent ?? '';
  const heard = (root: HTMLElement): string => root.querySelector('.cdk-visually-hidden')?.textContent ?? '';

  it.each([
    [1234.56, false, `R$${NBSP}1.234,56`],
    [-1234.56, false, `-R$${NBSP}1.234,56`],
    [-1234.56, true, `R$${NBSP}1.234,56`],
    [0, false, `R$${NBSP}0,00`],
    [null, false, ''],
    [undefined, false, ''],
  ])('à mostra, %s (sem sinal: %s) é o texto do rfCurrency, sem mais nada', async (value, unsigned, text) => {
    // Arrange e Act
    const root = await render(value, unsigned);

    // Assert
    expect(root.textContent).toBe(text);
    expect(root.childElementCount).toBe(0);
  });

  it.each([1234.56, 0, 0.01, 1234567890.12])(
    'escondido, %s vira sempre os mesmos quatro pontos, e o leitor de tela ouve "valor escondido"',
    async (value) => {
      // Arrange
      hide();

      // Act
      const root = await render(value);

      // Assert
      expect(seen(root)).toBe('••••');
      expect(heard(root)).toBe('valor escondido');
      expect(root.textContent).toBe('••••valor escondido');
      expect(root.innerHTML).not.toMatch(/R\$|\d{2}/);
    },
  );

  it('escondido, o sinal do negativo continua, e no modo sem sinal não aparece', async () => {
    // Arrange
    hide();

    // Act
    const signed = await render(-85.39);
    const unsigned = await render(-85.39, true);

    // Assert
    expect(signed.textContent).toBe('-••••valor escondido');
    expect(unsigned.textContent).toBe('••••valor escondido');
  });

  it.each([null, undefined])('escondido, %s continua sem valor', async (value) => {
    // Arrange
    hide();

    // Act
    const root = await render(value);

    // Assert
    expect(root.textContent).toBe('');
  });

  it('troca na hora quando a escolha muda', async () => {
    // Arrange
    const hidden = hide();
    const fixture = TestBed.createComponent(SentenceHost);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const before = root.textContent;

    // Act
    hidden.set(false);
    await fixture.whenStable();

    // Assert
    expect(before).toBe('Você colocou ••••valor escondido e perdeu ••••valor escondido.');
    expect(root.textContent).toBe(`Você colocou R$${NBSP}1.234,56 e perdeu R$${NBSP}85,39.`);
  });
});
