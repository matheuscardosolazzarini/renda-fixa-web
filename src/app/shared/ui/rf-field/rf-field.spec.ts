import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RfField, RfFieldAction, RfFieldControl } from './rf-field';

@Component({
  selector: 'rf-field-test-host',
  imports: [RfField, RfFieldControl],
  template: `
    <rf-field
      label="Valor do depósito"
      [hint]="hint()"
      [error]="error()"
      [prefix]="prefix()"
      [suffix]="suffix()"
      [unitLabel]="unitLabel()"
    >
      <input rfFieldControl type="text" inputmode="decimal" aria-describedby="ja-existe" />
    </rf-field>
    <p id="ja-existe">Texto que o controle já tinha</p>
  `,
})
class FieldHost {
  readonly hint = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly prefix = signal<string | null>(null);
  readonly suffix = signal<string | null>(null);
  readonly unitLabel = signal<string | null>(null);
}

@Component({
  selector: 'rf-field-plain-host',
  imports: [RfField, RfFieldControl],
  template: `
    <rf-field label="Tipo">
      <select rfFieldControl>
        <option value="cdb">CDB</option>
      </select>
    </rf-field>
  `,
})
class PlainSelectHost {}

@Component({
  selector: 'rf-field-action-host',
  imports: [RfField, RfFieldAction, RfFieldControl],
  template: `
    <rf-field label="Senha" hint="Uma frase.">
      <input rfFieldControl type="password" />
      <button rfFieldAction type="button">Mostrar</button>
    </rf-field>
  `,
})
class ActionHost {}

describe('RfField', () => {
  async function renderAction(): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(ActionHost);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('põe o botão de rfFieldAction no fim da moldura, depois do controle (T-393)', async () => {
    // Arrange / Act
    const root = await renderAction();

    // Assert
    const frame = root.querySelector('.rf-field__frame');
    const button = root.querySelector('button');
    expect(button?.parentElement).toBe(frame);
    expect(frame?.lastElementChild).toBe(button);
    expect(button?.classList.contains('rf-field__action')).toBe(true);
  });

  it('o clique no botão não é levado ao controle como o do prefixo', async () => {
    // Arrange
    const root = await renderAction();
    const button = root.querySelector('button') as HTMLButtonElement;
    button.focus();

    // Act
    button.click();

    // Assert
    expect(document.activeElement).not.toBe(root.querySelector('input'));
  });

  it('esconde o botão de mostrar senha do Edge, para não haver dois', async () => {
    // Arrange / Act
    await renderAction();

    // Assert
    const styles = Array.from(document.querySelectorAll('style'), (style) => style.textContent).join('\n');
    expect(styles).toMatch(/::-ms-reveal\s*\{[^}]*display:\s*none/);
  });

  async function create(): Promise<{ host: FieldHost; root: HTMLElement; input: HTMLInputElement }> {
    const fixture = TestBed.createComponent(FieldHost);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const input = root.querySelector<HTMLInputElement>('input');
    if (!input) {
      throw new Error('O controle projetado não foi renderizado.');
    }
    return { host: fixture.componentInstance, root, input };
  }

  async function settle(): Promise<void> {
    // Mudança de signal do host precisa de um ciclo de detecção antes da leitura do DOM.
    await TestBed.inject(ApplicationRef).whenStable();
  }

  function describedBy(input: HTMLElement): string[] {
    return (input.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id.length > 0);
  }

  it('liga o rótulo ao controle por for e id e dá ao controle o nome acessível com o unitLabel, sem espaço antes da vírgula (T-52)', async () => {
    // Arrange
    const { host, root, input } = await create();

    // Act
    host.unitLabel.set(', em reais');
    await settle();

    // Assert
    const label = root.querySelector('label');
    expect(input.id).not.toBe('');
    expect(label?.getAttribute('for')).toBe(input.id);
    expect(label?.textContent.trim()).toBe('Valor do depósito');
    expect(label?.querySelector('.cdk-visually-hidden')).toBeNull();
    expect(input.getAttribute('aria-label')).toBe('Valor do depósito, em reais');
  });

  it('sem unitLabel não põe aria-label no controle, e o nome acessível vem só do rótulo (T-52)', async () => {
    // Arrange
    const { host, input } = await create();

    // Act
    host.unitLabel.set(', em reais');
    await settle();
    host.unitLabel.set(null);
    await settle();

    // Assert
    expect(input.hasAttribute('aria-label')).toBe(false);
  });

  it('com dica, acrescenta o id dela ao aria-describedby, preservando o id que o controle já tinha (T-53)', async () => {
    // Arrange
    const { host, root, input } = await create();

    // Act
    host.hint.set('Use vírgula para os centavos.');
    await settle();

    // Assert
    const hint = root.querySelector('.rf-field__hint');
    expect(hint?.textContent.trim()).toBe('Use vírgula para os centavos.');
    expect(describedBy(input)).toEqual(['ja-existe', hint?.id]);
  });

  it('com erro, põe aria-invalid, mostra a mensagem e acrescenta o id dela; sem erro, tira os dois (T-54)', async () => {
    // Arrange
    const { host, root, input } = await create();

    // Act
    host.error.set('Informe um valor maior que zero.');
    await settle();

    // Assert
    const message = root.querySelector('.rf-field__error');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(message?.textContent.trim()).toBe('Informe um valor maior que zero.');
    expect(describedBy(input)).toEqual(['ja-existe', message?.id]);

    // Act
    host.error.set(null);
    await settle();

    // Assert
    expect(input.hasAttribute('aria-invalid')).toBe(false);
    expect(root.querySelector('.rf-field__error')).toBeNull();
    expect(describedBy(input)).toEqual(['ja-existe']);
  });

  it('com dica e erro juntos, mantém os três ids na ordem: o que já existia, a dica e o erro', async () => {
    // Arrange
    const { host, root, input } = await create();

    // Act
    host.hint.set('Dica.');
    host.error.set('Erro.');
    await settle();

    // Assert
    const hint = root.querySelector('.rf-field__hint');
    const message = root.querySelector('.rf-field__error');
    expect(describedBy(input)).toEqual(['ja-existe', hint?.id, message?.id]);
  });

  it('marca a moldura com a classe de erro só enquanto há erro', async () => {
    // Arrange
    const { host, root } = await create();
    const field = root.querySelector('rf-field');

    // Act
    host.error.set('Erro.');
    await settle();
    const withError = field?.classList.contains('rf-field--invalid');
    host.error.set(null);
    await settle();

    // Assert
    expect(withError).toBe(true);
    expect(field?.classList.contains('rf-field--invalid')).toBe(false);
  });

  it('mostra prefixo e sufixo com aria-hidden, e clicar no prefixo foca o controle (T-55)', async () => {
    // Arrange
    const { host, root, input } = await create();
    host.prefix.set('R$');
    host.suffix.set('%');
    await settle();
    const prefix = root.querySelector<HTMLElement>('.rf-field__prefix');
    const suffix = root.querySelector<HTMLElement>('.rf-field__suffix');

    // Act
    prefix?.click();

    // Assert
    expect(prefix?.textContent.trim()).toBe('R$');
    expect(prefix?.getAttribute('aria-hidden')).toBe('true');
    expect(suffix?.textContent.trim()).toBe('%');
    expect(suffix?.getAttribute('aria-hidden')).toBe('true');
    expect(document.activeElement).toBe(input);
  });

  it('clicar no sufixo também foca o controle', async () => {
    // Arrange
    const { host, root, input } = await create();
    host.suffix.set('%');
    await settle();

    // Act
    root.querySelector<HTMLElement>('.rf-field__suffix')?.click();

    // Assert
    expect(document.activeElement).toBe(input);
  });

  it('sem prefixo nem sufixo, não renderiza os elementos deles', async () => {
    // Arrange
    const { root } = await create();

    // Assert
    expect(root.querySelector('.rf-field__prefix')).toBeNull();
    expect(root.querySelector('.rf-field__suffix')).toBeNull();
  });

  it('num select sem aria-describedby, dica nem erro, liga o rótulo e não cria o atributo', async () => {
    // Arrange
    const fixture = TestBed.createComponent(PlainSelectHost);

    // Act
    await fixture.whenStable();

    // Assert
    const root = fixture.nativeElement as HTMLElement;
    const select = root.querySelector('select');
    expect(select?.id).not.toBe('');
    expect(root.querySelector('label')?.getAttribute('for')).toBe(select?.id);
    expect(select?.hasAttribute('aria-describedby')).toBe(false);
    expect(select?.hasAttribute('aria-invalid')).toBe(false);
  });
});
