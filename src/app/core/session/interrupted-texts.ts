import type { FormRecord, FormScreen, InterruptedReport, RecoveredForm } from './interrupted-form';
import type { SessionEnd } from './session';

interface ScreenTexts {
  name: string;
  checkAfterDiscard: string;
  checkOnReturn: string;
  /** O link para conferir em outra aba: o texto e o destino, a partir do investimento da tela. */
  openLabel: string;
  openCommands: (target: string) => string[];
}

/** O nome da tela e o que conferir antes de repetir o envio, em cada uma (DESIGN.md, seção 8). */
const SCREENS: Record<FormScreen, ScreenTexts> = {
  'create-investment': {
    name: 'Cadastrar investimento',
    openLabel: 'Abrir Meus investimentos em outra aba',
    openCommands: () => ['/investimentos'],
    checkAfterDiscard: 'Confira em Meus investimentos antes de cadastrar de novo.',
    checkOnReturn: 'confira em Meus investimentos se ele já aparece antes de salvar de novo.',
  },
  'edit-investment': {
    name: 'Editar investimento',
    openLabel: 'Abrir o investimento em outra aba',
    openCommands: (id) => ['/investimentos', id],
    checkAfterDiscard: 'Confira o investimento antes de salvar de novo.',
    checkOnReturn: 'confira o investimento antes de salvar de novo.',
  },
  'create-deposit': {
    name: 'Registrar depósito',
    openLabel: 'Abrir Depósitos em outra aba',
    openCommands: () => ['/depositos'],
    checkAfterDiscard: 'Confira em Depósitos antes de registrar de novo.',
    checkOnReturn: 'confira em Depósitos se ele já aparece antes de registrar de novo.',
  },
};

/** O que foi descartado. Um envio sem resposta nunca é dito como não salvo. */
function discardedText({ screen, unanswered }: FormRecord, afterMinutes = false): string {
  const { name, checkAfterDiscard } = SCREENS[screen];
  if (unanswered) return `Não sabemos se o que você enviou em ${name} foi salvo. ${checkAfterDiscard}`;
  return `O que você tinha preenchido em ${name} foi descartado${afterMinutes ? ' depois de 30 minutos' : ''}.`;
}

/** A entrada quando o investimento do cadastro já foi salvo: o aviso inteiro, sem o nome da tela (decisão 12). */
function savedInvestmentText(end: SessionEnd['reason'], report: NonNullable<InterruptedReport>): string {
  const { kind, unanswered } = report;
  if (kind === 'expired') {
    return unanswered
      ? 'O investimento foi salvo. Entre e confira em Depósitos antes de registrar de novo.'
      : 'O investimento foi salvo, mas o depósito não. Entre para registrá-lo de novo.';
  }
  if (kind === 'held') {
    return unanswered
      ? 'Sua sessão terminou. O investimento foi salvo. Entre para conferir o depósito.'
      : 'Sua sessão terminou. O investimento foi salvo, mas o depósito não. Entre para registrá-lo.';
  }
  const left = end === 'signed-out' || report.signedOut;
  const opening = left ? 'Você saiu da sua conta.' : 'Sua sessão terminou.';
  return unanswered
    ? `${opening} O investimento foi salvo. Confira em Depósitos antes de registrar de novo.`
    : `${opening} O investimento foi salvo, mas o depósito não.`;
}

/** O aviso de `/entrar`: como acabou a sessão desta aba e o que houve com o formulário. */
export function signInNotice(end: SessionEnd['reason'] | null, report: InterruptedReport): string | null {
  if (end === null) return null;
  if (report?.investmentSaved) return savedInvestmentText(end, report);
  // O prazo vencido troca o aviso inteiro.
  if (report?.kind === 'expired') return discardedText(report, true);
  const ended = end === 'signed-out' ? 'Você saiu da sua conta.' : 'Sua sessão terminou. Entre de novo para continuar.';
  if (report === null) return ended;
  if (report.kind === 'discarded') return `${ended} ${discardedText(report)}`;
  const { name } = SCREENS[report.screen];
  return report.unanswered
    ? `${ended} Não sabemos se o que você enviou em ${name} foi salvo. Entre com a mesma conta para conferir.`
    : `${ended} O que você preencheu em ${name} ainda não foi salvo. Entre com a mesma conta em até 30 minutos, sem recarregar a página, para continuar de onde parou.`;
}

/** O aviso no alto do formulário recuperado. */
export function recoveredNotice(screen: FormScreen, { unanswered, investmentSaved }: RecoveredForm): string {
  if (unanswered) {
    return `Recuperamos o que você tinha preenchido. O envio anterior ficou sem resposta: ${SCREENS[screen].checkOnReturn}`;
  }
  return investmentSaved
    ? 'O investimento foi salvo. Falta registrar o depósito.'
    : 'Recuperamos o que você tinha preenchido. Confira e salve.';
}

/** O link do aviso recuperado, para conferir em outra aba sem perder o que voltou (decisão 13). */
export function recoveredLink(
  screen: FormScreen,
  target: string,
  { unanswered }: RecoveredForm,
): { label: string; commands: string[] } | null {
  const { openLabel, openCommands } = SCREENS[screen];
  return unanswered ? { label: openLabel, commands: openCommands(target) } : null;
}

/** O que a Início soma ao aviso de que a aba passou a mostrar outra conta. */
export function switchedNotice({ screen, unanswered }: FormRecord): string {
  const { name } = SCREENS[screen];
  return unanswered
    ? `Não sabemos se o que você enviou em ${name}, na outra conta, foi salvo.`
    : `O que você tinha preenchido em ${name}, na outra conta, foi descartado.`;
}
