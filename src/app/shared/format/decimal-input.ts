/** Converte dinheiro digitado em pt-BR para decimal com ponto, sem passar por number. */
export function parseMoney(text: string): string | null {
  const normalized = text.trim().replace(/^R\$\s*/, '');
  const match = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(normalized);

  if (match === null) {
    return null;
  }

  const integer = match[1].replaceAll('.', '');
  return match[2] ? `${integer}.${match[2]}` : integer;
}

/** Converte uma taxa digitada em pt-BR para decimal com ponto. */
export function parseDecimal(text: string, maxPlaces: number): string | null {
  const normalized = text.trim().replace(/%$/, '').trim();
  const match = /^(\d+)(?:,(\d+))?$/.exec(normalized);

  if (match === null || (normalized.includes(',') && match[2].length > maxPlaces)) {
    return null;
  }

  return match[2] ? `${match[1]}.${match[2]}` : match[1];
}

/** Expande a representação decimal de um número, inclusive quando String usa notação exponencial. */
export function formatDecimalInput(value: number): string {
  const text = String(value);
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(text);

  if (match === null) {
    return text.replace('.', ',');
  }

  const [, sign, integer, fraction = '', exponentText = '0'] = match;
  const digits = integer + fraction;
  const decimalPosition = integer.length + Number(exponentText);
  let expanded: string;

  if (decimalPosition <= 0) {
    expanded = `0.${'0'.repeat(-decimalPosition)}${digits}`;
  } else if (decimalPosition >= digits.length) {
    expanded = `${digits}${'0'.repeat(decimalPosition - digits.length)}`;
  } else {
    expanded = `${digits.slice(0, decimalPosition)}.${digits.slice(decimalPosition)}`;
  }

  return `${sign}${expanded}`.replace('.', ',');
}
