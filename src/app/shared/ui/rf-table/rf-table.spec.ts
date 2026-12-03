import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RfTable } from './rf-table';

@Component({
  selector: 'rf-table-test-host',
  imports: [RfTable],
  template: `
    <rf-table [captionVisible]="captionVisible()">
      <table>
        <caption>
          Seus depósitos
        </caption>
        <thead>
          <tr>
            <th scope="col">Depósito</th>
            <th scope="col" class="rf-table__number">Recebe hoje</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.amount) {
            <tr>
              <td data-label="Depósito">{{ row.amount }}</td>
              <td data-label="Recebe hoje" class="rf-table__number">{{ row.net }}</td>
            </tr>
          }
        </tbody>
      </table>
    </rf-table>
  `,
})
class TableHost {
  readonly captionVisible = signal(false);
  readonly rows = signal([{ amount: 'R$ 10.000,00', net: 'R$ 10.792,25' }]);
}

@Component({
  selector: 'rf-table-own-role-host',
  imports: [RfTable],
  template: `
    <rf-table>
      <table>
        <tbody>
          <tr>
            <td role="gridcell" data-label="Depósito">R$ 10.000,00</td>
          </tr>
        </tbody>
      </table>
    </rf-table>
  `,
})
class OwnRoleHost {}

interface MediaStub {
  setMatches(matches: boolean): void;
  restore(): void;
}

const CARD_QUERY = '(max-width: 640px)';

/** O jsdom não tem `matchMedia`: o teste diz se a janela está no layout de cartão e pode mudar de ideia. */
function stubCardLayout(initial: boolean): MediaStub {
  const original = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  let matches = initial;
  const listeners = new Set<() => void>();
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      get matches() {
        return query === CARD_QUERY && matches;
      },
      media: query,
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    }),
  });
  return {
    setMatches(value) {
      matches = value;
      listeners.forEach((listener) => {
        listener();
      });
    },
    restore() {
      if (original) {
        Object.defineProperty(window, 'matchMedia', original);
      } else {
        Reflect.deleteProperty(window, 'matchMedia');
      }
    },
  };
}

describe('RfTable', () => {
  async function render(): Promise<{ fixture: ComponentFixture<TableHost>; root: HTMLElement }> {
    const fixture = TestBed.createComponent(TableHost);
    await fixture.whenStable();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  const roleOf = (root: HTMLElement, selector: string): (string | null)[] =>
    Array.from(root.querySelectorAll(selector)).map((element) => element.getAttribute('role'));

  it('mantém a <table> projetada, com o <caption> e as células do consumidor (T-118)', async () => {
    // Arrange e Act
    const { root } = await render();

    // Assert
    const table = root.querySelector('rf-table table');
    expect(table).not.toBeNull();
    expect(table?.querySelector('caption')?.textContent.trim()).toBe('Seus depósitos');
    expect(table?.querySelectorAll('th')).toHaveLength(2);
    expect(table?.querySelectorAll('tbody td')).toHaveLength(2);
    expect(table?.querySelector<HTMLElement>('td')?.dataset['label']).toBe('Depósito');
  });

  it('o caption é só para leitor de tela por padrão e visível com captionVisible (T-118)', async () => {
    // Arrange
    const { fixture, root } = await render();
    const frame = root.querySelector('rf-table');

    // Act
    const visibleByDefault = frame?.classList.contains('rf-table--caption-visible');
    fixture.componentInstance.captionVisible.set(true);
    await fixture.whenStable();

    // Assert
    expect(visibleByDefault).toBe(false);
    expect(frame?.classList.contains('rf-table--caption-visible')).toBe(true);
  });

  describe('no layout de cartão (até 640 px)', () => {
    let media: MediaStub;

    afterEach(() => {
      media.restore();
    });

    it('põe os papéis table, rowgroup, row, columnheader e cell explícitos na tabela projetada (T-124)', async () => {
      // Arrange
      media = stubCardLayout(true);

      // Act
      const { root } = await render();

      // Assert
      expect(roleOf(root, 'table')).toEqual(['table']);
      expect(roleOf(root, 'thead, tbody')).toEqual(['rowgroup', 'rowgroup']);
      expect(roleOf(root, 'tr')).toEqual(['row', 'row']);
      expect(roleOf(root, 'th')).toEqual(['columnheader', 'columnheader']);
      expect(roleOf(root, 'td')).toEqual(['cell', 'cell']);
    });

    it('dá os papéis também às linhas que chegam depois (T-124)', async () => {
      // Arrange
      media = stubCardLayout(true);
      const { fixture, root } = await render();

      // Act
      fixture.componentInstance.rows.update((rows) => [...rows, { amount: 'R$ 5.000,00', net: 'R$ 5.297,12' }]);
      await fixture.whenStable();
      await new Promise<void>((resolve) => {
        setTimeout(resolve);
      });

      // Assert
      expect(roleOf(root, 'tbody tr')).toEqual(['row', 'row']);
      expect(roleOf(root, 'tbody td')).toEqual(['cell', 'cell', 'cell', 'cell']);
    });

    it('tira os papéis quando a janela volta ao layout de tabela, e põe de novo ao voltar ao cartão (T-124)', async () => {
      // Arrange
      media = stubCardLayout(true);
      const { root } = await render();

      // Act
      media.setMatches(false);
      const afterDesktop = roleOf(root, 'table, thead, tbody, tr, th, td');
      media.setMatches(true);
      const afterCard = roleOf(root, 'table');

      // Assert
      expect(afterDesktop.every((role) => role === null)).toBe(true);
      expect(afterCard).toEqual(['table']);
    });

    it('respeita o papel que o consumidor já tinha posto', async () => {
      // Arrange
      media = stubCardLayout(true);
      const fixture = TestBed.createComponent(OwnRoleHost);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      const roleBefore = root.querySelector('td')?.getAttribute('role');

      // Act
      media.setMatches(false);

      // Assert
      expect(roleBefore).toBe('gridcell');
      expect(root.querySelector('td')?.getAttribute('role')).toBe('gridcell');
      expect(root.querySelector('table')?.getAttribute('role')).toBeNull();
    });
  });

  it('no layout de tabela (acima de 640 px) a tabela nativa fica sem papel explícito (T-125)', async () => {
    // Arrange
    const media = stubCardLayout(false);

    // Act
    const { root } = await render();

    // Assert
    expect(roleOf(root, 'table, thead, tbody, tr, th, td').every((role) => role === null)).toBe(true);
    media.restore();
  });

  it('numa janela sem matchMedia deixa a tabela nativa como está', async () => {
    // Arrange
    const original = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    Reflect.deleteProperty(window, 'matchMedia');

    // Act
    const { root } = await render();

    // Assert
    expect(roleOf(root, 'table')).toEqual([null]);
    if (original) {
      Object.defineProperty(window, 'matchMedia', original);
    }
  });
});
