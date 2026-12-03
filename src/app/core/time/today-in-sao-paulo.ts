import { InjectionToken } from '@angular/core';

const SAO_PAULO_TIME_ZONE = 'America/Sao_Paulo';

/** `en-CA` formata a data como `aaaa-mm-dd`, o mesmo formato do `DateOnly` da API. */
const SAO_PAULO_DATE_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: SAO_PAULO_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * "Hoje" no fuso de São Paulo, como `aaaa-mm-dd` (D-07). Só formata o instante atual: nenhuma data da API passa por
 * `Date`. O relógio é injetável para os testes.
 */
export function todayInSaoPaulo(now: () => Date = () => new Date()): string {
  return SAO_PAULO_DATE_FORMAT.format(now());
}

/**
 * O "hoje" que as telas comparam com a data usada. Fica num token para os testes fixarem a data sem mexer no relógio
 * (D-07: nada de `new Date()` em teste de regra de data).
 */
export const TODAY = new InjectionToken<() => string>('TODAY', {
  providedIn: 'root',
  factory: () => () => todayInSaoPaulo(),
});
