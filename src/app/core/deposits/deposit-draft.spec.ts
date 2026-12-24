import { depositDraftState, readDepositDraft } from './deposit-draft';

const EMPTY = { investedAmount: '', applicationDate: '' };

describe('rascunho do depósito no estado da navegação (T-344)', () => {
  it('lê o que foi escrito, com o valor como a pessoa digitou', () => {
    // Arrange
    const draft = { investedAmount: '8.000,00', applicationDate: '2026-11-03' };

    // Act
    const read = readDepositDraft(depositDraftState(draft));

    // Assert
    expect(read).toEqual(draft);
  });

  it.each([
    undefined,
    null,
    'texto',
    7,
    [],
    {},
    { depositDraft: null },
    { depositDraft: 'texto' },
    { depositDraft: [] },
  ])('sem rascunho no estado (%j), devolve os dois vazios', (state) => {
    expect(readDepositDraft(state)).toEqual(EMPTY);
  });

  it.each(['abc', '1234.56', '-5', '1e3', '', ' ', '<b>1</b>', 8000, null, undefined, {}, ['1']])(
    'valor inválido (%j) vira campo vazio, sem perder a data',
    (investedAmount) => {
      expect(readDepositDraft({ depositDraft: { investedAmount, applicationDate: '2026-11-03' } })).toEqual({
        investedAmount: '',
        applicationDate: '2026-11-03',
      });
    },
  );

  it.each(['2026-02-30', '2026-13-01', '20261103', '2026-11-3', 'abc', '', '2026-11-03T10:00:00', 20261103, null, {}])(
    'data inválida (%j) vira campo vazio, sem perder o valor',
    (applicationDate) => {
      expect(readDepositDraft({ depositDraft: { investedAmount: '10,00', applicationDate } })).toEqual({
        investedAmount: '10,00',
        applicationDate: '',
      });
    },
  );
});
