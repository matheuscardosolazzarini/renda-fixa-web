import { parseMoney } from '../../shared/format/decimal-input';
import { parseReferenceDate } from '../portfolio/reference-date';

/** O que a pessoa digitou no primeiro depósito, como texto. Vazio quer dizer campo em branco. */
export interface DepositDraft {
  investedAmount: string;
  applicationDate: string;
}

const STATE_KEY = 'depositDraft';

/** O `state` da navegação que leva o rascunho ao registro do depósito, sem pôr valor nem data na URL. */
export function depositDraftState(draft: DepositDraft): Record<string, DepositDraft> {
  return { [STATE_KEY]: draft };
}

/** Lê o rascunho do `state`. O que faltar ou não for um valor ou uma data válidos vira campo vazio, sem erro. */
export function readDepositDraft(state: unknown): DepositDraft {
  const draft = isRecord(state) ? state[STATE_KEY] : null;
  const { investedAmount, applicationDate } = isRecord(draft) ? draft : {};
  return {
    investedAmount: typeof investedAmount === 'string' && parseMoney(investedAmount) !== null ? investedAmount : '',
    applicationDate: typeof applicationDate === 'string' ? (parseReferenceDate(applicationDate) ?? '') : '',
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
