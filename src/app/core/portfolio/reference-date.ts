const REFERENCE_DATE_FORMAT = /^(\d{4})-(\d{2})-(\d{2})$/;

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;
const FEBRUARY = 2;

/** Ano bissexto pela regra completa: divisível por 4, exceto por 100, salvo por 400. */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** O dia existe no calendário? Conta de inteiros, sem `Date` (D-07). */
function isCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) {
    return false;
  }
  const days = month === FEBRUARY && isLeapYear(year) ? DAYS_IN_MONTH[1] + 1 : DAYS_IN_MONTH[month - 1];
  return day <= days;
}

/**
 * Lê o `?data=` da URL. Só aceita o formato `aaaa-mm-dd` de um dia que existe no calendário (mês de 1 a 12, dia dentro do
 * mês, fevereiro com 29 só em ano bissexto); qualquer outra coisa (ou ausência) vale como sem data e a página tira o
 * parâmetro da URL. A conta é de inteiros: nunca converte para `Date` (D-07).
 */
export function parseReferenceDate(raw: string | undefined): string | null {
  if (raw === undefined) {
    return null;
  }
  const match = REFERENCE_DATE_FORMAT.exec(raw);
  if (match === null) {
    return null;
  }
  const [, year, month, day] = match;
  return isCalendarDate(Number(year), Number(month), Number(day)) ? raw : null;
}
