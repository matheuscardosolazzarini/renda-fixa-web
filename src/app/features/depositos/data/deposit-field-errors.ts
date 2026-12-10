export type DepositField = 'investedAmount' | 'applicationDate';

const FIELD_PREFIXES: readonly (readonly [string, DepositField])[] = [
  ['InvestedAmount ', 'investedAmount'],
  ["O valor do campo 'investedAmount'", 'investedAmount'],
  ['ApplicationDate ', 'applicationDate'],
  ["O valor do campo 'applicationDate'", 'applicationDate'],
  ['Data de aporte ', 'applicationDate'],
];

/** Mapeia mensagens conhecidas da API pelo começo do texto. */
export function fieldForApiMessage(message: string): DepositField | null {
  return FIELD_PREFIXES.find(([prefix]) => message.startsWith(prefix))?.[1] ?? null;
}
