import { Pipe, PipeTransform } from '@angular/core';

const fixedFormat = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compactFormat = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** `fixed`: sempre duas casas (`17,50%`). `compact`: até duas casas, sem zeros à direita (`17,5%`, `15%`). */
export type PercentMode = 'fixed' | 'compact';

/**
 * Formata um percentual que a API já manda em pontos (`12.5` vira `12,50%`). Não usa `style: 'percent'`, que
 * multiplicaria por 100: o front não calcula (D-07). O modo `compact` é o das taxas do investimento e das alíquotas
 * de IR e de IOF ("17,5%", "100% do CDI").
 */
@Pipe({ name: 'rfPercent' })
export class RfPercentPipe implements PipeTransform {
  transform(value: number | null | undefined, mode: PercentMode = 'fixed'): string {
    if (value === null || value === undefined) {
      return '';
    }
    const format = mode === 'compact' ? compactFormat : fixedFormat;
    return `${format.format(value)}%`;
  }
}
