import type { IndexAccumulation, IndexMonthly } from './index.models';
import { cutText, emptyText, meaningText, periodAnnouncement, periodText, toMonthlyBars } from './index-presentation';
import { readIndexAccumulation, readIndexMonthly } from './index.models';
import { thisYearPeriod, twelveMonthsPeriod } from './period';
import {
  exampleCdiAccumulation,
  exampleCdiMonthly,
  exampleIpcaAccumulation,
  exampleIpcaMonthly,
} from './testing/index-fixtures';

const cdiAccumulation = (): IndexAccumulation => readIndexAccumulation(exampleCdiAccumulation());
const ipcaAccumulation = (): IndexAccumulation => readIndexAccumulation(exampleIpcaAccumulation());
const cdiMonthly = (): IndexMonthly => readIndexMonthly(exampleCdiMonthly());
const ipcaMonthly = (): IndexMonthly => readIndexMonthly(exampleIpcaMonthly());

describe('index-presentation', () => {
  describe('toMonthlyBars', () => {
    it('T-291 leva cada mês da API para uma barra com o mesmo valor, o mesmo mês e as mesmas datas', () => {
      // Arrange
      const months = cdiMonthly().months;

      // Act
      const bars = toMonthlyBars(months);

      // Assert
      expect(bars).toHaveLength(13);
      expect(bars[0]).toEqual({
        month: '2025-12-01',
        value: 0.663582,
        partial: true,
        from: '2025-12-15',
        to: '2026-01-01',
      });
      expect(bars[12]).toEqual({
        month: '2026-12-01',
        value: 0.509042,
        partial: true,
        from: '2026-12-01',
        to: '2026-12-15',
      });
      expect(bars[5].partial).toBe(false);
    });

    it('T-291 mantém o sinal da deflação sem tocar no valor', () => {
      // Arrange e Act
      const bars = toMonthlyBars(ipcaMonthly().months);

      // Assert
      expect(bars[8].value).toBe(-0.32);
    });
  });

  describe('periodText', () => {
    it('T-284 CDI: o período que a API usou, de from até effectiveTo, em dd/mm/aaaa', () => {
      // Arrange e Act
      const text = periodText('Cdi', cdiAccumulation(), cdiMonthly());

      // Assert
      expect(text).toBe('De 15/12/2025 a 15/12/2026.');
    });

    it('T-284 inflação: do mês do primeiro item ao mês de effectiveTo, por extenso', () => {
      // Arrange e Act
      const text = periodText('Ipca', ipcaAccumulation(), ipcaMonthly());

      // Assert
      expect(text).toBe('De dezembro de 2025 a novembro de 2026.');
    });

    it('T-284 inflação de um mês só: "Em novembro de 2026.", sem "De novembro de 2026 a novembro de 2026."', () => {
      // Arrange
      const november = ipcaMonthly().months.filter((item) => item.month === '2026-11-01');
      const monthly = { ...ipcaMonthly(), months: november };

      // Act
      const text = periodText('Ipca', ipcaAccumulation(), monthly);

      // Assert
      expect(november).toHaveLength(1);
      expect(text).toBe('Em novembro de 2026.');
    });
  });

  describe('meaningText', () => {
    it('T-284 CDI explica o que o número quer dizer', () => {
      // Arrange e Act
      const text = meaningText('Cdi', cdiAccumulation());

      // Assert
      expect(text).toBe(
        'Um investimento de 100% do CDI aplicado no início e resgatado no fim do período rendeu isso, antes do imposto.',
      );
    });

    it('T-284 inflação diz "subiram" com acumulado positivo e "caíram" com negativo', () => {
      // Arrange
      const positive = ipcaAccumulation();
      const negative = { ...ipcaAccumulation(), accumulatedPercentage: -0.5 };

      // Act e Assert
      expect(meaningText('Ipca', positive)).toBe('É quanto, em média, os preços subiram.');
      expect(meaningText('Ipca', negative)).toBe('É quanto, em média, os preços caíram.');
    });

    it('T-284 inflação em zero ainda diz "subiram": só o negativo muda a frase', () => {
      // Arrange
      const zero = { ...ipcaAccumulation(), accumulatedPercentage: 0 };

      // Act e Assert
      expect(meaningText('Ipca', zero)).toBe('É quanto, em média, os preços subiram.');
    });
  });

  describe('cutText', () => {
    it('T-285 CDI com corte diz, sem acusar a pessoa, até que dia o Banco Central não publicou tudo; sem corte não diz nada', () => {
      // Arrange
      const cut = { ...cdiAccumulation(), to: '2026-12-31' };

      // Act e Assert
      expect(cutText('Cdi', cut)).toBe('O Banco Central ainda não publicou o CDI de todos os dias até 31/12/2026.');
      expect(cutText('Cdi', cdiAccumulation())).toBeNull();
    });

    it('T-285 inflação com corte diz o mês mais recente divulgado; sem corte não diz nada', () => {
      // Arrange
      const uncut = { ...ipcaAccumulation(), effectiveTo: '2026-12-15' };

      // Act e Assert
      expect(cutText('Ipca', ipcaAccumulation())).toBe(
        'A inflação mais recente divulgada pelo IBGE é a de novembro de 2026.',
      );
      expect(cutText('Ipca', uncut)).toBeNull();
    });
  });

  describe('emptyText', () => {
    it('T-286 a frase do estado vazio de cada indicador', () => {
      // Arrange e Act e Assert
      expect(emptyText('Cdi')).toBe(
        'Não há CDI publicado neste período. O CDI só existe em dias úteis e sai no dia útil seguinte.',
      );
      expect(emptyText('Ipca')).toBe(
        'A inflação deste período ainda não saiu. O IBGE divulga a de cada mês no mês seguinte.',
      );
    });
  });

  describe('periodAnnouncement', () => {
    it('T-290 anuncia o período pedido em dd/mm/aaaa', () => {
      // Arrange
      const period = thisYearPeriod('2026-12-15');

      // Act
      const text = periodAnnouncement(period);

      // Assert
      expect(text).toBe('Valores de 01/01/2026 a 15/12/2026.');
      expect(periodAnnouncement(twelveMonthsPeriod('2026-12-15'))).toBe('Valores de 15/12/2025 a 15/12/2026.');
    });
  });
});
