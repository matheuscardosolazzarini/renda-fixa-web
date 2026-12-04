import { PositionProjection } from '../../../core/portfolio/portfolio.models';
import { examplePositionProjection } from '../../../core/portfolio/testing/portfolio-fixtures';
import {
  firstDepositRulerTitle,
  iofFreeHint,
  iofLine,
  nextTaxText,
  signedAmount,
  sortDeposits,
  taxLabel,
  taxLine,
} from './deposit-texts';

const NBSP = String.fromCodePoint(0xa0);

function deposit(overrides: Partial<PositionProjection> = {}): PositionProjection {
  return { ...(examplePositionProjection() as PositionProjection), ...overrides };
}

describe('sortDeposits (T-146)', () => {
  it('ordena do depósito mais antigo para o mais recente, pela data como texto', () => {
    // Arrange
    const recent = deposit({ positionId: 'b', applicationDate: '2026-11-18' });
    const old = deposit({ positionId: 'a', applicationDate: '2026-06-01' });
    const middle = deposit({ positionId: 'c', applicationDate: '2026-09-30' });

    // Act
    const sorted = sortDeposits([recent, old, middle]);

    // Assert
    expect(sorted.map((item) => item.positionId)).toEqual(['a', 'c', 'b']);
  });

  it('desempata pelo positionId e não altera a lista recebida', () => {
    // Arrange
    const second = deposit({ positionId: 'zz', applicationDate: '2026-06-01' });
    const first = deposit({ positionId: 'aa', applicationDate: '2026-06-01' });
    const received = [second, first];

    // Act
    const sorted = sortDeposits(received);

    // Assert
    expect(sorted.map((item) => item.positionId)).toEqual(['aa', 'zz']);
    expect(received).toEqual([second, first]);
  });

  it('trata a lista nula como vazia', () => {
    // Arrange e Act
    const sorted = sortDeposits(null);

    // Assert
    expect(sorted).toEqual([]);
  });
});

describe('taxLabel', () => {
  it('escreve a alíquota no modo compact', () => {
    // Arrange
    const position = deposit({ taxRate: 17.5 });

    // Act e Assert
    expect(taxLabel(position)).toBe('17,5%');
  });

  it('diz "sem Imposto de Renda" quando a alíquota é zero', () => {
    // Arrange
    const position = deposit({ taxRate: 0 });

    // Act e Assert
    expect(taxLabel(position)).toBe('sem Imposto de Renda');
  });
});

describe('nextTaxText (T-147)', () => {
  it('diz para quanto o imposto cai e quando, só com a alíquota e a data preenchidas', () => {
    // Arrange
    const position = deposit({ nextTaxRate: 15, nextTaxRateDate: '2026-12-01' });

    // Act e Assert
    expect(nextTaxText(position)).toBe('o imposto cai para 15% em 01/12/2026');
  });

  it.each([
    { nextTaxRate: null, nextTaxRateDate: null },
    { nextTaxRate: 15, nextTaxRateDate: null },
    { nextTaxRate: null, nextTaxRateDate: '2026-12-01' },
    { nextTaxRate: undefined, nextTaxRateDate: undefined },
  ])('não escreve nada com a próxima faixa incompleta ($nextTaxRate, $nextTaxRateDate)', (overrides) => {
    // Arrange
    const position = deposit(overrides);

    // Act e Assert
    expect(nextTaxText(position)).toBeNull();
  });
});

describe('taxLine', () => {
  it('escreve o Imposto de Renda como valor negativo, só quando maior que zero', () => {
    // Arrange
    const withTax = deposit({ taxAmount: 18.11 });
    const withoutTax = deposit({ taxAmount: 0 });

    // Act e Assert
    expect(taxLine(withTax)).toBe(`−${NBSP}R$${NBSP}18,11 de Imposto de Renda`);
    expect(taxLine(withoutTax)).toBeNull();
  });
});

describe('iofLine e iofFreeHint (T-148 a T-150)', () => {
  it('com IOF cobrado, escreve o valor e a alíquota sobre o rendimento', () => {
    // Arrange
    const position = deposit({ iofAmount: 2.48, iofRate: 40 });

    // Act e Assert
    expect(iofLine(position)).toBe(`−${NBSP}R$${NBSP}2,48 de IOF (40% do rendimento)`);
  });

  it('com IOF cobrado e iofFreeDate preenchido, a dica traz a data', () => {
    // Arrange
    const position = deposit({ iofAmount: 2.48, iofRate: 40, iofFreeDate: '2026-12-18' });

    // Act e Assert
    expect(iofFreeHint(position)).toBe('o IOF deixa de ser cobrado em 18/12/2026');
  });

  it('com IOF cobrado e iofFreeDate nulo, escreve a linha do IOF sem a dica', () => {
    // Arrange
    const position = deposit({ iofAmount: 2.48, iofRate: 40, iofFreeDate: null });

    // Act e Assert
    expect(iofLine(position)).not.toBeNull();
    expect(iofFreeHint(position)).toBeNull();
  });

  it('com IOF zero, não escreve linha nem dica, mesmo com iofFreeDate preenchido', () => {
    // Arrange
    const position = deposit({ iofAmount: 0, iofRate: 0, iofFreeDate: '2026-12-18' });

    // Act e Assert
    expect(iofLine(position)).toBeNull();
    expect(iofFreeHint(position)).toBeNull();
  });
});

describe('signedAmount', () => {
  it('põe "+" no ganho, "−" na perda e nada no zero, sempre com o valor sem sinal', () => {
    // Arrange e Act e Assert
    expect(signedAmount(103.5)).toBe(`+${NBSP}R$${NBSP}103,50`);
    expect(signedAmount(-4.2)).toBe(`−${NBSP}R$${NBSP}4,20`);
    expect(signedAmount(0)).toBe(`R$${NBSP}0,00`);
  });
});

describe('firstDepositRulerTitle (T-154)', () => {
  it('com próxima faixa preenchida, o título diz quando o imposto do primeiro depósito cai e para quanto', () => {
    // Arrange
    const oldest = deposit({ nextTaxRate: 15, nextTaxRateDate: '2026-12-01' });

    // Act e Assert
    expect(firstDepositRulerTitle(oldest)).toBe('Em 01/12/2026 o imposto do seu primeiro depósito cai para 15%');
  });

  it('sem próxima faixa, o título só nomeia o imposto do primeiro depósito', () => {
    // Arrange
    const oldest = deposit({ nextTaxRate: null, nextTaxRateDate: null });

    // Act e Assert
    expect(firstDepositRulerTitle(oldest)).toBe('O imposto do seu primeiro depósito');
  });
});

describe('sinal do valor (code points, DESIGN §4.3)', () => {
  const points = (text: string | null): (number | undefined)[] =>
    Array.from(text ?? '', (char) => char.codePointAt(0)).slice(0, 5);

  it('o menos é U+2212, seguido de U+00A0 e do "R$" com U+00A0 depois dele, no valor, no imposto e no IOF', () => {
    // Arrange
    const taxed = deposit({ taxAmount: 18.11, iofAmount: 2.48, iofRate: 40 });

    // Act e Assert
    expect(points(signedAmount(-4.2))).toEqual([0x2212, 0xa0, 0x52, 0x24, 0xa0]);
    expect(points(taxLine(taxed))).toEqual([0x2212, 0xa0, 0x52, 0x24, 0xa0]);
    expect(points(iofLine(taxed))).toEqual([0x2212, 0xa0, 0x52, 0x24, 0xa0]);
  });

  it('o mais é U+002B, seguido de U+00A0', () => {
    // Arrange e Act e Assert
    expect(points(signedAmount(103.5))).toEqual([0x2b, 0xa0, 0x52, 0x24, 0xa0]);
  });
});

describe('"cerca de" nas linhas de imposto e de IOF', () => {
  it('com approximate, taxLine e iofLine começam com "cerca de" e sem ele ficam como antes', () => {
    // Arrange
    const taxed = deposit({ taxAmount: 18.11, iofAmount: 2.48, iofRate: 40 });

    // Act e Assert
    expect(taxLine(taxed, true)).toBe(`cerca de −${NBSP}R$${NBSP}18,11 de Imposto de Renda`);
    expect(iofLine(taxed, true)).toBe(`cerca de −${NBSP}R$${NBSP}2,48 de IOF (40% do rendimento)`);
    expect(taxLine(taxed)).toBe(`−${NBSP}R$${NBSP}18,11 de Imposto de Renda`);
  });

  it('com approximate, imposto e IOF zerados continuam sem linha (nada de "cerca de" em zero)', () => {
    // Arrange
    const zeroed = deposit({ taxAmount: 0, iofAmount: 0 });

    // Act e Assert
    expect(taxLine(zeroed, true)).toBeNull();
    expect(iofLine(zeroed, true)).toBeNull();
  });
});
