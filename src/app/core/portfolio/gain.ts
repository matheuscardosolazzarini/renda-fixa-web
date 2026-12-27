const NO_BREAK_SPACE = String.fromCodePoint(0xa0);

export interface GainDescription {
  /** "+" ou "−" já com o espaço sem quebra que o separa do "R$", ou vazio no zero. */
  sign: string;
  tone: 'positive' | 'negative' | 'neutral';
  /** O valor como a API o mandou. Quem o escreve é o `rf-money`, sem o sinal, para saber se esconder (UI-19). */
  amount: number;
}

/** O sinal e o tom do ganho líquido já calculado pela API, sem calcular nada. */
export function describeGain(amount: number): GainDescription {
  const tone = amount > 0 ? 'positive' : amount < 0 ? 'negative' : 'neutral';
  const sign = amount > 0 ? '+' : amount < 0 ? '−' : '';
  return { sign: sign && sign + NO_BREAK_SPACE, tone, amount };
}
