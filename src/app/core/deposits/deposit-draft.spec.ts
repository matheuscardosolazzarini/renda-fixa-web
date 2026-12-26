import { depositDraftState, isForeignDraft, readDepositDraft, withoutDraft } from './deposit-draft';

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

describe('rascunho do depósito de outra conta (T-378)', () => {
  const draft = { investedAmount: '8.000,00', applicationDate: '2026-11-03' };

  it('a mesma conta lê o que digitou', () => {
    expect(readDepositDraft(depositDraftState(draft, 'conta-a'), 'conta-a')).toEqual(draft);
    expect(isForeignDraft(depositDraftState(draft, 'conta-a'), 'conta-a')).toBe(false);
  });

  it.each([
    ['de outra conta', depositDraftState(draft, 'conta-b'), 'conta-a'],
    ['sem conta, lido por uma conta', depositDraftState(draft), 'conta-a'],
    ['de uma conta, lido sem conta', depositDraftState(draft, 'conta-b'), null],
  ])('o rascunho %s é ignorado', (_case, state, accountId) => {
    expect(readDepositDraft(state, accountId)).toEqual(EMPTY);
    expect(isForeignDraft(state, accountId)).toBe(true);
  });

  it('um estado sem rascunho não é de outra conta', () => {
    expect(isForeignDraft({ navigationId: 3 }, 'conta-a')).toBe(false);
    expect(isForeignDraft(null, 'conta-a')).toBe(false);
  });

  it('tira o rascunho e deixa o resto do estado', () => {
    expect(withoutDraft({ navigationId: 3, ...depositDraftState(draft, 'conta-b') })).toEqual({ navigationId: 3 });
  });
});

describe('rascunho do depósito de outra sessão (QA-W8-02)', () => {
  const draft = { investedAmount: '8.000,00', applicationDate: '2026-11-03' };

  it('a sessão que o criou lê o que foi digitado', () => {
    const state = depositDraftState(draft, 'conta-a', 'sessao-1');

    expect(readDepositDraft(state, 'conta-a', 'sessao-1')).toEqual(draft);
    expect(isForeignDraft(state, 'conta-a', 'sessao-1')).toBe(false);
  });

  it.each([
    ['de outra sessão da mesma conta', depositDraftState(draft, 'conta-a', 'sessao-1')],
    ['sem marca de sessão', depositDraftState(draft, 'conta-a')],
    ['de outra conta com a mesma marca', depositDraftState(draft, 'conta-b', 'sessao-2')],
  ])('o rascunho %s é ignorado', (_case, state) => {
    expect(readDepositDraft(state, 'conta-a', 'sessao-2')).toEqual(EMPTY);
    expect(isForeignDraft(state, 'conta-a', 'sessao-2')).toBe(true);
  });

  it('a marca sai do estado junto com o rascunho', () => {
    const state = { navigationId: 3, ...depositDraftState(draft, 'conta-a', 'sessao-1') };

    expect(withoutDraft(state)).toEqual({ navigationId: 3 });
  });
});
