import { Component, inputBinding } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RfAmount, type AmountSize } from './rf-amount';

@Component({
  selector: 'rf-amount-support-host',
  imports: [RfAmount],
  template: `
    <rf-amount label="Se você resgatar tudo hoje, recebe" [value]="51913.12" size="display">
      Você colocou R$ 48.200,00
    </rf-amount>
  `,
})
class SupportHost {}

interface RenderOptions {
  value: number | null;
  size?: AmountSize;
  approximate?: boolean;
}

describe('RfAmount', () => {
  async function render(options: RenderOptions): Promise<HTMLElement> {
    const bindings = [
      inputBinding('label', () => 'Se você resgatar tudo hoje, recebe'),
      inputBinding('value', () => options.value),
      inputBinding('size', () => options.size ?? 'display'),
      inputBinding('approximate', () => options.approximate ?? false),
    ];
    const fixture = TestBed.createComponent(RfAmount, { bindings });
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function visual(root: HTMLElement): HTMLElement {
    const found = root.querySelector<HTMLElement>('.rf-amount__visual');
    if (!found) {
      throw new Error('bloco visual não renderizou');
    }
    return found;
  }

  function spoken(root: HTMLElement): HTMLElement {
    const found = root.querySelector<HTMLElement>('.cdk-visually-hidden');
    if (!found) {
      throw new Error('texto só para leitor não renderizou');
    }
    return found;
  }

  it('em display mostra R$ 51.913 e ,12 em marcação separada, o bloco visual inteiro escondido e o valor completo só para leitor (T-43)', async () => {
    // Arrange e Act
    const root = await render({ value: 51913.12, size: 'display' });

    // Assert
    const block = visual(root);
    expect(block.getAttribute('aria-hidden')).toBe('true');
    expect(block.querySelector('.rf-amount__main')?.textContent).toBe('R$ 51.913');
    expect(block.querySelector('.rf-amount__cents')?.textContent).toBe(',12');
    expect(spoken(root).textContent.trim()).toBe('R$ 51.913,12');
    expect(spoken(root).closest('[aria-hidden="true"]')).toBeNull();
  });

  it('em hero também separa os centavos', async () => {
    // Arrange e Act
    const root = await render({ value: 1003.15, size: 'hero' });

    // Assert
    expect(root.querySelector('.rf-amount__main')?.textContent).toBe('R$ 1.003');
    expect(root.querySelector('.rf-amount__cents')?.textContent).toBe(',15');
    expect(root.classList).toContain('rf-amount--hero');
  });

  it('com approximate mostra "cerca de" antes do valor, para o olho e para o leitor (T-44)', async () => {
    // Arrange e Act
    const root = await render({ value: 11900, approximate: true });

    // Assert
    expect(visual(root).textContent.trim().startsWith('cerca de')).toBe(true);
    expect(visual(root).textContent).toContain('R$ 11.900');
    expect(spoken(root).textContent.trim()).toBe('cerca de R$ 11.900,00');
  });

  it('sem approximate não mostra "cerca de" em lugar nenhum', async () => {
    // Arrange e Act
    const root = await render({ value: 11900 });

    // Assert
    expect(root.textContent).not.toContain('cerca de');
  });

  it('com value nulo mostra o traço escondido e "sem valor" só para leitor, sem número (UI-09) (T-45)', async () => {
    // Arrange e Act
    const root = await render({ value: null, approximate: true });

    // Assert
    const dash = root.querySelector('.rf-amount__empty');
    expect(dash?.textContent).toBe('—');
    expect(dash?.getAttribute('aria-hidden')).toBe('true');
    expect(spoken(root).textContent.trim()).toBe('sem valor');
    expect(root.textContent).not.toMatch(/\d/);
    expect(root.textContent).not.toContain('R$');
    expect(root.textContent).not.toContain('cerca de');
    expect(root.querySelector('.rf-amount__cents')).toBeNull();
  });

  it('em body não separa os centavos (T-46)', async () => {
    // Arrange e Act
    const root = await render({ value: 51913.12, size: 'body' });

    // Assert
    expect(root.querySelector('.rf-amount__cents')).toBeNull();
    expect(root.querySelector('.rf-amount__main')?.textContent).toBe('R$ 51.913,12');
    expect(visual(root).getAttribute('aria-hidden')).toBe('true');
    expect(spoken(root).textContent.trim()).toBe('R$ 51.913,12');
  });

  it('mostra o rótulo como texto visível e lido pelo leitor, fora do bloco escondido', async () => {
    // Arrange e Act
    const root = await render({ value: 10 });

    // Assert
    const label = root.querySelector('.rf-amount__label');
    expect(label?.textContent.trim()).toBe('Se você resgatar tudo hoje, recebe');
    expect(label?.closest('[aria-hidden="true"]')).toBeNull();
  });

  it('mostra o conteúdo projetado na linha de apoio', async () => {
    // Arrange
    const fixture = TestBed.createComponent(SupportHost);

    // Act
    await fixture.whenStable();

    // Assert
    const support = (fixture.nativeElement as HTMLElement).querySelector('.rf-amount__support');
    expect(support?.textContent.trim()).toBe('Você colocou R$ 48.200,00');
  });

  it('usa o tamanho body por padrão e a classe do tamanho no host', async () => {
    // Arrange
    const fixture = TestBed.createComponent(RfAmount, {
      bindings: [inputBinding('label', () => 'Valor'), inputBinding('value', () => 5)],
    });

    // Act
    await fixture.whenStable();

    // Assert
    expect((fixture.nativeElement as HTMLElement).classList).toContain('rf-amount--body');
  });
});
