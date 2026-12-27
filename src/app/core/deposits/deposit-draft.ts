import { parseMoney } from '../../shared/format/decimal-input';
import { parseReferenceDate } from '../portfolio/reference-date';
import { belongsToSession } from '../session/account-state';

/** O que a pessoa digitou no primeiro depósito, como texto. Vazio quer dizer campo em branco. */
export interface DepositDraft {
  investedAmount: string;
  applicationDate: string;
}

export interface DepositDraftState {
  depositDraft?: DepositDraft;
  /** A conta que digitou. */
  accountId?: string;
  /** A sessão da aba em que digitou (`Session.sessionMark`). */
  sessionMark?: string;
}

const STATE_KEY = 'depositDraft';
const EMPTY: DepositDraft = { investedAmount: '', applicationDate: '' };

/** O `state` da navegação que leva o rascunho ao registro do depósito, sem pôr valor nem data na URL. */
export function depositDraftState(
  draft: DepositDraft,
  accountId: string | null = null,
  sessionMark: string | null = null,
): DepositDraftState {
  return {
    [STATE_KEY]: draft,
    ...(accountId === null ? {} : { accountId }),
    ...(sessionMark === null ? {} : { sessionMark }),
  };
}

/** O `state` guarda um rascunho de outra conta ou de outra sessão: quem lê o ignora e o apaga. */
export function isForeignDraft(state: unknown, accountId: string | null, sessionMark: string | null = null): boolean {
  return isRecord(state) && STATE_KEY in state && !belongsToSession(state, accountId, sessionMark);
}

/** O mesmo `state` sem o rascunho. */
export function withoutDraft(state: unknown): Record<string, unknown> {
  const entries = isRecord(state) ? Object.entries(state) : [];
  return Object.fromEntries(entries.filter(([key]) => ![STATE_KEY, 'accountId', 'sessionMark'].includes(key)));
}

/**
 * Lê o rascunho do `state`. O de outra conta ou de outra sessão não vale; o que faltar ou não for um valor ou uma data
 * válidos vira campo vazio, sem erro.
 */
export function readDepositDraft(
  state: unknown,
  accountId: string | null = null,
  sessionMark: string | null = null,
): DepositDraft {
  if (!isRecord(state) || !belongsToSession(state, accountId, sessionMark)) return { ...EMPTY };
  const draft = state[STATE_KEY];
  const { investedAmount, applicationDate } = isRecord(draft) ? draft : {};
  return {
    investedAmount: typeof investedAmount === 'string' && parseMoney(investedAmount) !== null ? investedAmount : '',
    applicationDate: typeof applicationDate === 'string' ? (parseReferenceDate(applicationDate) ?? '') : '',
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
