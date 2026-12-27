import type { FormScreen, InterruptedReport } from './interrupted-form';
import { recoveredLink, recoveredNotice, signInNotice, switchedNotice } from './interrupted-texts';

const ENDED = 'Sua sessão terminou. Entre de novo para continuar.';
const LEFT = 'Você saiu da sua conta.';

function report(kind: 'held' | 'discarded' | 'expired', screen: FormScreen, unanswered = false): InterruptedReport {
  return { kind, screen, unanswered };
}

describe('textos do formulário interrompido', () => {
  it.each([
    [null, null, null],
    [null, report('held', 'create-deposit'), null],
    ['lost', null, ENDED],
    ['switched', null, ENDED],
    ['signed-out', null, LEFT],
    [
      'lost',
      report('held', 'create-deposit'),
      `${ENDED} O que você preencheu em Registrar depósito ainda não foi salvo. Entre com a mesma conta em até 30 minutos, sem recarregar a página, para continuar de onde parou.`,
    ],
    [
      'lost',
      report('held', 'create-deposit', true),
      `${ENDED} Não sabemos se o que você enviou em Registrar depósito foi salvo. Entre com a mesma conta para conferir.`,
    ],
    [
      'lost',
      report('expired', 'create-deposit'),
      'O que você tinha preenchido em Registrar depósito foi descartado depois de 30 minutos.',
    ],
    [
      'lost',
      report('expired', 'create-deposit', true),
      'Não sabemos se o que você enviou em Registrar depósito foi salvo. Confira em Depósitos antes de registrar de novo.',
    ],
    [
      'signed-out',
      report('discarded', 'create-deposit'),
      `${LEFT} O que você tinha preenchido em Registrar depósito foi descartado.`,
    ],
    [
      'signed-out',
      report('discarded', 'create-investment', true),
      `${LEFT} Não sabemos se o que você enviou em Cadastrar investimento foi salvo. Confira em Meus investimentos antes de cadastrar de novo.`,
    ],
    [
      'signed-out',
      report('discarded', 'edit-investment', true),
      `${LEFT} Não sabemos se o que você enviou em Editar investimento foi salvo. Confira o investimento antes de salvar de novo.`,
    ],
    [
      'lost',
      report('discarded', 'edit-investment'),
      `${ENDED} O que você tinha preenchido em Editar investimento foi descartado.`,
    ],
  ] as const)('em /entrar, com o fim "%s" e o relatório %o', (end, formReport, expected) => {
    // Arrange / Act
    const notice = signInNotice(end, formReport);

    // Assert
    expect(notice).toBe(expected);
  });

  const SAVED = { screen: 'create-deposit', unanswered: false, investmentSaved: true } as const;
  const SAVED_UNANSWERED = { ...SAVED, unanswered: true } as const;

  it.each([
    [
      'sessão perdida, depósito não salvo',
      'lost',
      { kind: 'held', ...SAVED },
      'Sua sessão terminou. O investimento foi salvo, mas o depósito não. Entre para registrá-lo.',
    ],
    [
      'sessão perdida, depósito sem resposta',
      'lost',
      { kind: 'held', ...SAVED_UNANSWERED },
      'Sua sessão terminou. O investimento foi salvo. Entre para conferir o depósito.',
    ],
    [
      'prazo vencido, depósito não salvo',
      'lost',
      { kind: 'expired', ...SAVED },
      'O investimento foi salvo, mas o depósito não. Entre para registrá-lo de novo.',
    ],
    [
      'prazo vencido, depósito sem resposta',
      'lost',
      { kind: 'expired', ...SAVED_UNANSWERED },
      'O investimento foi salvo. Entre e confira em Depósitos antes de registrar de novo.',
    ],
    [
      'saída, depósito não salvo',
      'signed-out',
      { kind: 'discarded', ...SAVED },
      'Você saiu da sua conta. O investimento foi salvo, mas o depósito não.',
    ],
    [
      'saída, depósito sem resposta',
      'signed-out',
      { kind: 'discarded', ...SAVED_UNANSWERED },
      'Você saiu da sua conta. O investimento foi salvo. Confira em Depósitos antes de registrar de novo.',
    ],
    [
      'saída em outra aba depois de a sessão terminar, depósito não salvo',
      'lost',
      { kind: 'discarded', ...SAVED, signedOut: true },
      'Você saiu da sua conta. O investimento foi salvo, mas o depósito não.',
    ],
    [
      'saída em outra aba depois de a sessão terminar, depósito sem resposta',
      'lost',
      { kind: 'discarded', ...SAVED_UNANSWERED, signedOut: true },
      'Você saiu da sua conta. O investimento foi salvo. Confira em Depósitos antes de registrar de novo.',
    ],
    [
      'descarte por sessão perdida, depósito não salvo',
      'lost',
      { kind: 'discarded', ...SAVED },
      'Sua sessão terminou. O investimento foi salvo, mas o depósito não.',
    ],
    [
      'descarte por sessão perdida, depósito sem resposta',
      'lost',
      { kind: 'discarded', ...SAVED_UNANSWERED },
      'Sua sessão terminou. O investimento foi salvo. Confira em Depósitos antes de registrar de novo.',
    ],
  ] as const)('com o investimento já salvo (T-431): %s', (_situation, end, formReport, expected) => {
    // Arrange / Act
    const notice = signInNotice(end, formReport);

    // Assert
    expect(notice).toBe(expected);
  });

  it.each([
    ['create-investment', '', 'Abrir Meus investimentos em outra aba', ['/investimentos']],
    ['create-deposit', 'id-1', 'Abrir Depósitos em outra aba', ['/depositos']],
    ['edit-investment', 'id-1', 'Abrir o investimento em outra aba', ['/investimentos', 'id-1']],
  ] as const)('com envio sem resposta, o link de %s abre a lista certa (T-432)', (screen, target, label, commands) => {
    // Arrange
    const recovered = { values: {}, unanswered: true, investmentSaved: false };

    // Act
    const link = recoveredLink(screen, target, recovered);

    // Assert
    expect(link).toEqual({ label, commands });
  });

  it('sem envio pendente, o aviso de recuperado não tem link (T-432)', () => {
    // Arrange
    const recovered = { values: {}, unanswered: false, investmentSaved: true };

    // Act
    const link = recoveredLink('create-deposit', 'id-1', recovered);

    // Assert
    expect(link).toBeNull();
  });

  it.each([
    ['create-investment', false, false, 'Recuperamos o que você tinha preenchido. Confira e salve.'],
    ['create-deposit', false, false, 'Recuperamos o que você tinha preenchido. Confira e salve.'],
    [
      'create-investment',
      true,
      false,
      'Recuperamos o que você tinha preenchido. O envio anterior ficou sem resposta: confira em Meus investimentos se ele já aparece antes de salvar de novo.',
    ],
    [
      'create-deposit',
      true,
      false,
      'Recuperamos o que você tinha preenchido. O envio anterior ficou sem resposta: confira em Depósitos se ele já aparece antes de registrar de novo.',
    ],
    [
      'edit-investment',
      true,
      false,
      'Recuperamos o que você tinha preenchido. O envio anterior ficou sem resposta: confira o investimento antes de salvar de novo.',
    ],
    ['create-deposit', false, true, 'O investimento foi salvo. Falta registrar o depósito.'],
    [
      'create-deposit',
      true,
      true,
      'Recuperamos o que você tinha preenchido. O envio anterior ficou sem resposta: confira em Depósitos se ele já aparece antes de registrar de novo.',
    ],
  ] as const)(
    'na volta a %s (sem resposta: %s, investimento salvo: %s)',
    (screen, unanswered, investmentSaved, expected) => {
      // Arrange / Act
      const notice = recoveredNotice(screen, { values: {}, unanswered, investmentSaved });

      // Assert
      expect(notice).toBe(expected);
    },
  );

  it.each([
    ['create-deposit', false, 'O que você tinha preenchido em Registrar depósito, na outra conta, foi descartado.'],
    ['edit-investment', true, 'Não sabemos se o que você enviou em Editar investimento, na outra conta, foi salvo.'],
  ] as const)('na troca de conta, em %s (sem resposta: %s)', (screen, unanswered, expected) => {
    // Arrange / Act
    const notice = switchedNotice({ screen, unanswered });

    // Assert
    expect(notice).toBe(expected);
  });
});
