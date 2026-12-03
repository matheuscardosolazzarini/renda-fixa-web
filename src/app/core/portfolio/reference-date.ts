const REFERENCE_DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Lê o `?data=` da URL. Só aceita o formato `aaaa-mm-dd`; qualquer outra coisa (ou ausência) vale como sem data. Só
 * confere o formato, nunca converte para `Date` (D-07): se o dia não existir, a API responde 400 e a tela mostra a
 * mensagem.
 */
export function parseReferenceDate(raw: string | undefined): string | null {
  return raw !== undefined && REFERENCE_DATE_FORMAT.test(raw) ? raw : null;
}
