import { inputBinding } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RfTaxRuler } from './rf-tax-ruler';

describe('RfTaxRuler', () => {
  async function render(currentRate: number): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(RfTaxRuler, { bindings: [inputBinding('currentRate', () => currentRate)] });
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const items = (root: HTMLElement): HTMLElement[] => Array.from(root.querySelectorAll<HTMLElement>('ol > li'));
  const text = (element: HTMLElement): string => element.textContent.replaceAll(/\s+/g, ' ').trim();

  it('com 17.5 marca só a terceira faixa com "você está aqui" no texto (T-115)', async () => {
    // Arrange e Act
    const root = await render(17.5);

    // Assert
    const marked = items(root).map((item) => text(item).includes('você está aqui'));
    expect(marked).toEqual([false, false, true, false]);
  });

  it('"você está aqui" é texto visível, e a faixa atual leva a classe do acento (T-115)', async () => {
    // Arrange e Act
    const root = await render(17.5);

    // Assert
    const third = items(root)[2];
    expect(third.classList.contains('rf-tax-ruler__step--current')).toBe(true);
    expect(third.querySelector('.cdk-visually-hidden')).toBeNull();
    expect(third.querySelector('.rf-tax-ruler__here')?.textContent.trim()).toBe('você está aqui');
  });

  it('com 15 marca a última faixa (T-116)', async () => {
    // Arrange e Act
    const root = await render(15);

    // Assert
    const marked = items(root).map((item) => text(item).includes('você está aqui'));
    expect(marked).toEqual([false, false, false, true]);
  });

  it('com 22.5 marca a primeira faixa e as outras ainda vão chegar (T-116)', async () => {
    // Arrange e Act
    const root = await render(22.5);

    // Assert
    const list = items(root).map(text);
    expect(list[0]).toContain('você está aqui');
    expect(list.slice(1).every((entry) => entry.includes('ainda vai chegar'))).toBe(true);
  });

  it.each([0, 12, 30, Number.NaN])('com %s, que não é uma faixa da tabela, nenhuma é marcada (T-116)', async (rate) => {
    // Arrange e Act
    const root = await render(rate);

    // Assert
    const all = items(root).map(text);
    expect(all).toHaveLength(4);
    expect(all.some((entry) => entry.includes('você está aqui'))).toBe(false);
    expect(all.some((entry) => entry.includes('já passou') || entry.includes('ainda vai chegar'))).toBe(false);
  });

  it('é uma lista ordenada com quatro itens, nas faixas da RN-03 em dias (T-117)', async () => {
    // Arrange e Act
    const root = await render(17.5);

    // Assert
    expect(root.querySelectorAll('ol')).toHaveLength(1);
    const list = items(root).map(text);
    expect(list).toHaveLength(4);
    expect(list[0]).toContain('22,5%');
    expect(list[0]).toContain('até 180 dias');
    expect(list[1]).toContain('20%');
    expect(list[1]).toContain('de 181 a 360 dias');
    expect(list[2]).toContain('17,5%');
    expect(list[2]).toContain('de 361 a 720 dias');
    expect(list[3]).toContain('15%');
    expect(list[3]).toContain('depois de 720 dias');
  });

  it('diz "já passou" nas anteriores e "ainda vai chegar" nas seguintes, só para leitor de tela (T-117)', async () => {
    // Arrange e Act
    const root = await render(17.5);

    // Assert
    const hidden = items(root).map((item) => item.querySelector('.cdk-visually-hidden')?.textContent.trim() ?? null);
    expect(hidden).toEqual(['já passou', 'já passou', null, 'ainda vai chegar']);
  });

  it('mostra o subtítulo "quanto mais tempo, menos imposto" (T-117)', async () => {
    // Arrange e Act
    const root = await render(17.5);

    // Assert
    expect(text(root)).toContain('quanto mais tempo, menos imposto');
  });

  it('a lista tem um nome acessível (T-117)', async () => {
    // Arrange e Act
    const root = await render(17.5);

    // Assert
    expect(root.querySelector('ol')?.getAttribute('aria-label')).toBe('Imposto de Renda por tempo de aplicação');
  });
});
