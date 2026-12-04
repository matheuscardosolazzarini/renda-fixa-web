import { inputBinding, outputBinding } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RfReferenceDate } from './rf-reference-date';

interface Rendered {
  root: HTMLElement;
  input: HTMLInputElement;
  applied: string[];
  latest: { count: number };
}

describe('RfReferenceDate', () => {
  async function render(options: { value: string | null; showLatest?: boolean }): Promise<Rendered> {
    const applied: string[] = [];
    const latest = { count: 0 };
    const fixture = TestBed.createComponent(RfReferenceDate, {
      bindings: [
        inputBinding('value', () => options.value),
        inputBinding('showLatest', () => options.showLatest ?? false),
        outputBinding<string>('apply', (date) => {
          applied.push(date);
        }),
        outputBinding('latest', () => {
          latest.count += 1;
        }),
      ],
    });
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const input = root.querySelector<HTMLInputElement>('input[type="date"]');
    if (!input) {
      throw new Error('O campo de data não foi renderizado.');
    }
    return { root, input, applied, latest };
  }

  const buttonNamed = (root: HTMLElement, name: string): HTMLButtonElement | undefined =>
    Array.from(root.querySelectorAll('button')).find((button) => button.textContent.trim() === name);

  function type(input: HTMLInputElement, date: string): void {
    input.value = date;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  it('tem o rótulo "Ver os valores em outra data" ligado ao campo de data e o botão "Ver valores"', async () => {
    // Arrange e Act
    const { root, input } = await render({ value: '2026-10-30' });

    // Assert
    const label = root.querySelector<HTMLLabelElement>('label');
    expect(label?.textContent.trim()).toBe('Ver os valores em outra data');
    expect(label?.htmlFor).toBe(input.id);
    expect(input.id).not.toBe('');
    expect(buttonNamed(root, 'Ver valores')?.type).toBe('submit');
  });

  it('mostra a data recebida no campo', async () => {
    // Arrange e Act
    const { input } = await render({ value: '2026-10-30' });

    // Assert
    expect(input.value).toBe('2026-10-30');
  });

  it('com a data nula deixa o campo vazio', async () => {
    // Arrange e Act
    const { input } = await render({ value: null });

    // Assert
    expect(input.value).toBe('');
  });

  it('não emite apply ao digitar (T-119)', async () => {
    // Arrange
    const { input, applied } = await render({ value: '2026-10-30' });

    // Act
    type(input, '2026-11-02');

    // Assert
    expect(applied).toEqual([]);
  });

  it('emite apply com a data do campo ao clicar em "Ver valores" (T-119)', async () => {
    // Arrange
    const { root, input, applied } = await render({ value: '2026-10-30' });
    type(input, '2026-11-02');

    // Act
    buttonNamed(root, 'Ver valores')?.click();

    // Assert
    expect(applied).toEqual(['2026-11-02']);
  });

  it('emite apply ao enviar o formulário, que é o que o Enter faz no campo (T-119)', async () => {
    // Arrange
    const { root, input, applied } = await render({ value: '2026-10-30' });
    type(input, '2026-11-02');

    // Act
    root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    // Assert
    expect(applied).toEqual(['2026-11-02']);
  });

  it('o envio do formulário não recarrega a página (T-119)', async () => {
    // Arrange
    const { root, input } = await render({ value: '2026-10-30' });
    type(input, '2026-11-02');
    const submit = new Event('submit', { bubbles: true, cancelable: true });

    // Act
    root.querySelector('form')?.dispatchEvent(submit);

    // Assert
    expect(submit.defaultPrevented).toBe(true);
  });

  it('não emite apply com a mesma data da atual (T-120)', async () => {
    // Arrange
    const { root, input, applied } = await render({ value: '2026-10-30' });
    type(input, '2026-10-30');

    // Act
    buttonNamed(root, 'Ver valores')?.click();

    // Assert
    expect(applied).toEqual([]);
  });

  it('não emite apply com o campo vazio ou incompleto (T-120)', async () => {
    // Arrange
    const { root, input, applied } = await render({ value: '2026-10-30' });
    type(input, '');

    // Act
    buttonNamed(root, 'Ver valores')?.click();

    // Assert
    expect(applied).toEqual([]);
  });

  it('sem data atual, emite apply com a data escolhida (T-120)', async () => {
    // Arrange
    const { root, input, applied } = await render({ value: null });
    type(input, '2026-11-02');

    // Act
    buttonNamed(root, 'Ver valores')?.click();

    // Assert
    expect(applied).toEqual(['2026-11-02']);
  });

  it('"Ver os valores mais recentes" só aparece com showLatest (T-120)', async () => {
    // Arrange e Act
    const without = await render({ value: '2026-10-30', showLatest: false });
    const withLatest = await render({ value: '2026-10-30', showLatest: true });

    // Assert
    expect(buttonNamed(without.root, 'Ver os valores mais recentes')).toBeUndefined();
    expect(buttonNamed(withLatest.root, 'Ver os valores mais recentes')?.type).toBe('button');
  });

  it('"Ver os valores mais recentes" emite latest, sem apply, e leva o foco ao campo (T-120)', async () => {
    // Arrange
    const { root, input, applied, latest } = await render({ value: '2026-10-30', showLatest: true });
    document.body.append(root);

    // Act
    buttonNamed(root, 'Ver os valores mais recentes')?.click();

    // Assert
    expect(latest.count).toBe(1);
    expect(applied).toEqual([]);
    expect(document.activeElement).toBe(input);
    root.remove();
  });

  it('focus() leva o foco ao campo de data', async () => {
    // Arrange
    const fixture = TestBed.createComponent(RfReferenceDate, { bindings: [inputBinding('value', () => null)] });
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    document.body.append(root);

    // Act
    fixture.componentInstance.focus();

    // Assert
    expect(document.activeElement).toBe(root.querySelector('input[type="date"]'));
    root.remove();
  });
});
