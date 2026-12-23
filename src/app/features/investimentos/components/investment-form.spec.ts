import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { InvestmentForm, type InvestmentFormSubmission } from './investment-form';

function input(root: ParentNode, selector: string): HTMLInputElement {
  const element = root.querySelector<HTMLInputElement>(selector);
  if (element === null) throw new Error(`Elemento não encontrado: ${selector}`);
  return element;
}

describe('InvestmentForm', () => {
  async function render(): Promise<{
    fixture: ReturnType<typeof TestBed.createComponent<InvestmentForm>>;
    root: HTMLElement;
    form: HTMLFormElement;
  }> {
    const fixture = TestBed.createComponent(InvestmentForm);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    return { fixture, root, form: root.querySelector('form') as HTMLFormElement };
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('mostra os campos na ordem da tela e o painel de orientação (T-202)', async () => {
    // Arrange
    const { root, form } = await render();

    // Act
    const labels = Array.from(root.querySelectorAll('label, legend, .rf-choice__legend'))
      .map((element) => element.textContent.trim())
      .filter(Boolean);

    // Assert
    expect(form.hasAttribute('novalidate')).toBe(true);
    expect(labels.indexOf('Como você quer chamar este investimento')).toBeLessThan(labels.indexOf('Tipo'));
    expect(labels.indexOf('Tipo')).toBeLessThan(labels.indexOf('Banco ou emissor'));
    expect(labels.indexOf('Banco ou emissor')).toBeLessThan(labels.indexOf('Como ele rende'));
    expect(
      Array.from(root.querySelectorAll('.rf-field__label')).some((label) =>
        label.textContent.trim().startsWith('Taxa'),
      ),
    ).toBe(true);
    expect(labels.indexOf('Como ele rende')).toBeLessThan(labels.findIndex((label) => label.startsWith('Taxa')));
    expect(labels.indexOf('Data da emissão')).toBeLessThan(labels.indexOf('Data do vencimento'));
    expect(labels.indexOf('Data do vencimento')).toBeLessThan(labels.indexOf('Registrar também o primeiro depósito'));
    expect(root.textContent).toContain('Onde achar cada dado');
    expect(root.textContent).toContain('O tipo e como ele rende não mudam depois do cadastro.');
  });

  it('atualiza rótulo, sufixo e nome acessível da taxa conforme o indexador (T-203)', async () => {
    // Arrange
    const { fixture, root } = await render();
    const labels = () => root.querySelectorAll('.rf-field__label');

    // Act
    root.querySelector<HTMLInputElement>('input[value="Ipca"]')?.click();
    await fixture.whenStable();

    // Assert
    expect(Array.from(labels()).some((label) => label.textContent.includes('Taxa acima da inflação'))).toBe(true);
    expect(root.textContent).toContain('inflação +');
    expect(root.textContent).toContain('% ao ano');
    expect(
      root.querySelector<HTMLInputElement>('input[aria-label="Taxa acima da inflação, em % ao ano acima da inflação"]'),
    ).not.toBeNull();
  });

  it('aponta vencimento que não vem depois da emissão e limpa o erro quando a emissão muda (T-204)', async () => {
    // Arrange
    const { fixture, root, form } = await render();
    const emitted = vi.fn<(value: InvestmentFormSubmission) => void>();
    fixture.componentInstance.submitted.subscribe(emitted);
    const issueDate = input(root, 'input[type="date"]');
    const maturityDate = input(root, 'input[data-field="maturityDate"]');

    // Act
    issueDate.value = '2026-05-01';
    issueDate.dispatchEvent(new Event('input', { bubbles: true }));
    maturityDate.value = '2026-05-01';
    maturityDate.dispatchEvent(new Event('input', { bubbles: true }));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    // Assert
    expect(root.textContent).toContain('O vencimento precisa ser depois da emissão (01/05/2026).');
    expect(maturityDate.getAttribute('aria-invalid')).toBe('true');
    expect(emitted).not.toHaveBeenCalled();

    // Arrange
    issueDate.value = '2026-04-01';

    // Act
    issueDate.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();

    // Assert
    expect(root.textContent).not.toContain('O vencimento precisa ser depois da emissão');
  });

  it('recusa taxa vazia ou zero e foca o primeiro campo inválido (T-205)', async () => {
    // Arrange
    const { fixture, root, form } = await render();
    const emitted = vi.fn<(value: InvestmentFormSubmission) => void>();
    fixture.componentInstance.submitted.subscribe(emitted);
    const name = input(root, 'input[data-field="name"]');
    const rate = input(root, 'input[inputmode="decimal"]');
    name.value = 'Reserva';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    rate.value = '0,0';
    rate.dispatchEvent(new Event('input', { bubbles: true }));

    // Act
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    // Assert
    expect(root.textContent).toContain('A taxa precisa ser maior que zero.');
    expect(rate.getAttribute('aria-invalid')).toBe('true');
    expect(emitted).not.toHaveBeenCalled();

    // Arrange
    rate.value = '5';

    // Act
    rate.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    // Assert
    expect(rate.getAttribute('aria-invalid')).toBeNull();
    expect(rate.closest('rf-field')?.querySelector('.rf-field__error')).toBeNull();
    expect(root.textContent).toContain('Escolha uma opção.');
    expect(emitted).not.toHaveBeenCalled();
  });

  it('preserva valor e data ao ocultar o primeiro depósito e omite-os no envio (T-212)', async () => {
    // Arrange
    const { fixture, root, form } = await render();
    const emitted = vi.fn<(value: InvestmentFormSubmission) => void>();
    fixture.componentInstance.submitted.subscribe(emitted);
    const name = input(root, 'input[data-field="name"]');
    const issuer = input(root, 'input[autocomplete="organization"]');
    name.value = ' Reserva ';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    issuer.value = ' Banco ';
    issuer.dispatchEvent(new Event('input', { bubbles: true }));
    input(root, 'input[value="Cdb"]').click();
    input(root, 'input[value="Cdi"]').click();
    const rate = input(root, 'input[inputmode="decimal"]');
    const amount = input(root, 'input[placeholder="0,00"]');
    rate.value = '110,5';
    rate.dispatchEvent(new Event('input', { bubbles: true }));
    const dates = root.querySelectorAll<HTMLInputElement>('input[type="date"]');
    dates[0].value = '2026-01-01';
    dates[0].dispatchEvent(new Event('input', { bubbles: true }));
    dates[1].value = '2027-01-01';
    dates[1].dispatchEvent(new Event('input', { bubbles: true }));
    amount.value = '1.234,56';
    amount.dispatchEvent(new Event('input', { bubbles: true }));
    dates[2].value = '2026-01-02';
    dates[2].dispatchEvent(new Event('input', { bubbles: true }));

    // Act
    input(root, 'input[type="checkbox"]').click();
    await fixture.whenStable();

    // Assert
    expect(root.querySelector('input[placeholder="0,00"]')).toBeNull();

    // Arrange
    input(root, 'input[type="checkbox"]').click();
    await fixture.whenStable();
    const restoredAmount = input(root, 'input[placeholder="0,00"]');
    const restoredApplicationDate = input(root, 'input[data-field="applicationDate"]');
    expect(restoredAmount.value).toBe('1.234,56');
    expect(restoredApplicationDate.value).toBe('2026-01-02');
    restoredApplicationDate.value = '2025-12-31';

    // Act
    restoredApplicationDate.dispatchEvent(new Event('input', { bubbles: true }));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    // Assert
    expect(root.textContent).toContain('A data do depósito (31/12/2025) é anterior à emissão do Reserva (01/01/2026).');
    expect(emitted).not.toHaveBeenCalled();

    // Arrange
    input(root, 'input[type="checkbox"]').click();
    await fixture.whenStable();
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    // Act
    const submitted = emitted.mock.calls[0]?.[0];

    // Assert
    expect(submitted).toEqual({
      name: 'Reserva',
      issuer: 'Banco',
      assetType: 'Cdb',
      indexType: 'Cdi',
      rate: '110.5',
      issueDate: '2026-01-01',
      maturityDate: '2027-01-01',
    });
  });

  it('T-206 mostra erro externo no campo, marca aria-invalid e move o foco', async () => {
    // Arrange
    const { fixture, root } = await render();
    const rate = input(root, 'input[inputmode="decimal"]');

    // Act
    fixture.componentInstance.showExternalErrors([
      { field: 'rate', message: 'A taxa pode ser no máximo 500% do CDI.' },
    ]);
    await fixture.whenStable();

    // Assert
    expect(root.textContent).toContain('A taxa pode ser no máximo 500% do CDI.');
    expect(rate.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(rate);
  });

  interface FocusSnapshot {
    target: Element;
    invalid: string | null;
    description: string;
  }

  /** O que o leitor de tela encontra no instante em que o foco chega a um elemento (o grupo descreve os seus rádios). */
  function watchFocus(root: HTMLElement): FocusSnapshot[] {
    const seen: FocusSnapshot[] = [];
    root.addEventListener('focusin', (event) => {
      const target = event.target as HTMLElement;
      const holder = target.closest('fieldset') ?? target;
      const ids = (holder.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id !== '');
      seen.push({
        target,
        invalid: target.getAttribute('aria-invalid'),
        description: ids.map((id) => root.querySelector(`#${id}`)?.textContent.trim() ?? '').join(' '),
      });
    });
    return seen;
  }

  it('o campo recusado pela API já está marcado e descrito quando recebe o foco', async () => {
    // Arrange
    const { fixture, root } = await render();
    const rate = input(root, 'input[inputmode="decimal"]');
    const seen = watchFocus(root);

    // Act
    fixture.componentInstance.showExternalErrors([
      { field: 'rate', message: 'A taxa pode ser no máximo 500% do CDI.' },
    ]);
    await fixture.whenStable();

    // Assert
    expect(seen).toHaveLength(1);
    expect(seen[0].target).toBe(rate);
    expect(seen[0].invalid).toBe('true');
    expect(seen[0].description).toContain('A taxa pode ser no máximo 500% do CDI.');
  });

  it('no envio recusado pela validação local, o primeiro campo já está marcado e descrito quando recebe o foco', async () => {
    // Arrange
    const { fixture, root, form } = await render();
    const seen = watchFocus(root);

    // Act
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    // Assert
    expect(seen).toHaveLength(1);
    expect(seen[0].target).toBe(input(root, 'input[data-field="name"]'));
    expect(seen[0].invalid).toBe('true');
    expect(seen[0].description).toContain('Preencha este campo.');
  });

  it('no grupo recusado, o rádio já está marcado e o grupo descrito quando recebe o foco', async () => {
    // Arrange
    const { fixture, root, form } = await render();
    const name = input(root, 'input[data-field="name"]');
    name.value = 'Reserva';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    const seen = watchFocus(root);

    // Act
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    // Assert
    expect(seen).toHaveLength(1);
    expect(seen[0].target).toBe(input(root, 'input[value="Cdb"]'));
    expect(seen[0].invalid).toBe('true');
    expect(seen[0].description).toContain('Escolha uma opção.');
  });

  it('T-205 sem indexador escolhido, o erro fica só no grupo Como ele rende e não no campo da taxa', async () => {
    // Arrange
    const { fixture, root, form } = await render();
    const rate = input(root, 'input[inputmode="decimal"]');
    rate.value = '5';
    rate.dispatchEvent(new Event('input', { bubbles: true }));

    // Act
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    // Assert
    expect(rate.getAttribute('aria-invalid')).toBeNull();
    expect(rate.closest('rf-field')?.querySelector('.rf-field__error')).toBeNull();
    const indexGroup = Array.from(root.querySelectorAll('rf-choice')).find((choice) =>
      choice.textContent.includes('Como ele rende'),
    );
    expect(indexGroup?.textContent).toContain('Escolha uma opção.');
  });

  it('T-207 mudar a emissão limpa o erro externo da data do depósito, como o vencimento', async () => {
    // Arrange
    const { fixture, root } = await render();
    fixture.componentInstance.showExternalErrors([
      {
        field: 'applicationDate',
        message:
          'A data do depósito precisa estar entre a emissão (01/01/2026) e o vencimento (01/01/2027) do investimento.',
      },
    ]);
    await fixture.whenStable();
    expect(root.textContent).toContain('A data do depósito precisa estar entre');
    const issueDate = input(root, 'input[data-field="issueDate"]');

    // Act
    issueDate.value = '2026-01-01';
    issueDate.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();

    // Assert
    expect(root.textContent).not.toContain('A data do depósito precisa estar entre');
  });

  it('T-202 o divisor do primeiro depósito agrupa a caixa de marcação e o bloco de campos', async () => {
    // Arrange e Act
    const { root } = await render();

    // Assert
    const group = root.querySelector('.investment-form__first-deposit');
    expect(group?.querySelector('input[type="checkbox"]')).not.toBeNull();
    expect(group?.querySelector('.investment-form__deposit input[data-field="investedAmount"]')).not.toBeNull();
  });

  it('T-259 o Cancelar vai a /investimentos por padrão e ao destino recebido quando houver', async () => {
    // Arrange
    const { fixture, root } = await render();
    const cancel = () => Array.from(root.querySelectorAll('a')).find((link) => link.textContent.trim() === 'Cancelar');
    expect(cancel()?.getAttribute('href')).toBe('/investimentos');

    // Act
    fixture.componentRef.setInput('cancelLink', '/investimentos/24e7dc84-5fd4-4f14-91de-7a2e4156cade');
    await fixture.whenStable();

    // Assert
    expect(cancel()?.getAttribute('href')).toBe('/investimentos/24e7dc84-5fd4-4f14-91de-7a2e4156cade');
  });

  it('T-213 mostra tipo e indexador como texto e envia os campos editáveis sem alterá-los', async () => {
    // Arrange
    const fixture = TestBed.createComponent(InvestmentForm);
    fixture.componentRef.setInput('mode', 'edit');
    fixture.componentRef.setInput('initialValue', {
      name: 'Reserva',
      issuer: 'Banco XYZ',
      assetType: 'Cdb',
      indexType: 'Cdi',
      rate: '110,5',
      issueDate: '2026-01-01',
      maturityDate: '2027-01-01',
    });
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const emitted = vi.fn<(value: InvestmentFormSubmission) => void>();
    fixture.componentInstance.submitted.subscribe(emitted);

    // Act
    root
      .querySelector<HTMLFormElement>('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    // Assert
    expect(root.textContent).toContain('Tipo: CDB');
    expect(root.textContent).toContain('Como ele rende: uma porcentagem do CDI');
    expect(root.textContent).toContain('Não mudam depois do cadastro.');
    expect(root.textContent).toContain('Com depósitos registrados, as datas não podem mudar.');
    expect(root.querySelector('rf-choice')).toBeNull();
    expect(root.querySelector('input[type="checkbox"]')).toBeNull();
    expect(root.querySelectorAll('input[type="date"]')).toHaveLength(2);
    expect(emitted).toHaveBeenCalledWith({
      name: 'Reserva',
      issuer: 'Banco XYZ',
      rate: '110.5',
      issueDate: '2026-01-01',
      maturityDate: '2027-01-01',
    });
  });
});
