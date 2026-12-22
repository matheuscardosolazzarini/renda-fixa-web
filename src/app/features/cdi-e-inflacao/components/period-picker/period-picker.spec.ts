import { ComponentFixture, TestBed } from '@angular/core/testing';
import { customPeriod, thisYearPeriod, twelveMonthsPeriod, type IndexPeriod } from '../../data/period';
import { PeriodPicker } from './period-picker';

const TODAY_VALUE = '2026-12-15';

describe('PeriodPicker', () => {
  async function render(period: IndexPeriod): Promise<ComponentFixture<PeriodPicker>> {
    const fixture = TestBed.createComponent(PeriodPicker);
    fixture.componentRef.setInput('period', period);
    fixture.componentRef.setInput('today', TODAY_VALUE);
    await fixture.whenStable();
    return fixture;
  }

  it('com período escolhido à mão diz qual período vale, ao lado de "Escolher datas", com as datas em dd/mm/aaaa', async () => {
    // Arrange e Act
    const fixture = await render(customPeriod('2026-01-05', '2026-06-30'));

    // Assert
    const line = (fixture.nativeElement as HTMLElement).querySelector('.rf-period-picker__chosen');
    expect(line?.textContent.trim()).toBe('Você escolheu de 05/01/2026 a 30/06/2026.');
    expect(line?.previousElementSibling?.textContent.trim()).toBe('Escolher datas');
  });

  it('com o formulário aberto a linha do período continua na tela', async () => {
    // Arrange
    const fixture = await render(customPeriod('2026-01-05', '2026-06-30'));
    const root = fixture.nativeElement as HTMLElement;

    // Act
    Array.from(root.querySelectorAll('button'))
      .find((button) => button.textContent.trim() === 'Escolher datas')
      ?.click();
    await fixture.whenStable();

    // Assert
    expect(root.querySelector('form')).not.toBeNull();
    expect(root.querySelector('.rf-period-picker__chosen')?.textContent.trim()).toBe(
      'Você escolheu de 05/01/2026 a 30/06/2026.',
    );
  });

  it.each([
    ['12 meses', twelveMonthsPeriod(TODAY_VALUE)],
    ['Este ano', thisYearPeriod(TODAY_VALUE)],
  ])('com o atalho "%s" a linha do período não aparece', async (_name, period) => {
    // Arrange e Act
    const fixture = await render(period);

    // Assert
    expect((fixture.nativeElement as HTMLElement).querySelector('.rf-period-picker__chosen')).toBeNull();
  });
});
