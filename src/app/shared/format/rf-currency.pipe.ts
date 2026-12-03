import { Pipe, PipeTransform } from '@angular/core';

const currencyFormat = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** `signed`: como o formatador escreve (`-R$ 85,39`). `unsigned`: sem o sinal, para frases que dizem "perdeu". */
export type CurrencyMode = 'signed' | 'unsigned';

/**
 * Formata um valor em reais (`1003.15` vira `R$ 1.003,15`). Só formata, nunca calcula (D-07). O modo `unsigned` tira o
 * sinal do texto já formatado; não usa valor absoluto.
 */
@Pipe({ name: 'rfCurrency' })
export class RfCurrencyPipe implements PipeTransform {
  transform(value: number | null | undefined, mode: CurrencyMode = 'signed'): string {
    if (value === null || value === undefined) {
      return '';
    }
    const formatted = currencyFormat.format(value);
    return mode === 'unsigned' ? formatted.replace(/^[-−]/, '') : formatted;
  }
}
