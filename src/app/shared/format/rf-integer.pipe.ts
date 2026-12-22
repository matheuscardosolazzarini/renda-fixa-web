import { Pipe, PipeTransform } from '@angular/core';

const integerFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

/**
 * Formata uma contagem inteira (testes, componentes) em pt-BR, com ponto nos milhares (`1135` vira `1.135`). Não é
 * valor financeiro: dinheiro e percentual têm os próprios pipes.
 */
@Pipe({ name: 'rfInteger' })
export class RfIntegerPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    if (value === null || value === undefined) {
      return '';
    }
    return integerFormat.format(value);
  }
}
