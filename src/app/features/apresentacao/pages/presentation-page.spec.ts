import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type Provider, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { SectionAnchors } from '../../../core/layout/section-anchors';
import { amountsHiddenAs, seen } from '../../../core/preferences/testing/hidden-amounts-checks';
import { PresentationPage } from './presentation-page';

/** Tira todo espaço (inclusive o U+00A0 do formatador): compara o texto sem depender de como a legenda o quebra. */
function squash(value: string): string {
  return value.replace(/\s+/g, '');
}

class FakeAnchors {
  readonly visited: string[] = [];

  go(id: string): void {
    this.visited.push(id);
  }
}

describe('PresentationPage', () => {
  async function render(extraProviders: Provider[] = []): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), ...extraProviders],
    });
    const fixture = TestBed.createComponent(PresentationPage);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function text(root: HTMLElement): string {
    return root.textContent.replace(/\s+/g, ' ');
  }

  function section(root: HTMLElement, headingText: string): HTMLElement {
    const heading = Array.from(root.querySelectorAll('h1, h2')).find((item) => item.textContent.trim() === headingText);
    const found = heading?.closest('section');
    if (!found) {
      throw new Error(`Seção "${headingText}" não encontrada.`);
    }
    return found;
  }

  it('T-299 não chama a API', async () => {
    // Arrange
    const root = await render();

    // Act
    const httpMock = TestBed.inject(HttpTestingController);

    // Assert
    expect(root.querySelector('h1')).not.toBeNull();
    httpMock.expectNone(() => true);
    httpMock.verify();
  });

  it('mostra o <h1> da página e um só título de nível 1', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const headings = root.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(root.querySelector('h1')?.textContent.trim()).toBe('Saiba quanto o seu dinheiro rende de verdade.');
  });

  it('organiza a página nas seções do artboard, na ordem', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const titles = Array.from(root.querySelectorAll('h2')).map((heading) => heading.textContent.trim());
    expect(titles).toEqual([
      'O extrato mostra um valor. Você recebe outro.',
      'Como o Rende ajuda você',
      'Começar leva poucos minutos',
      'Dúvidas comuns',
      'Descubra quanto fica para você.',
    ]);
  });

  it('chama "Começar agora" de botão primário para /criar-conta, no alto e na chamada final (T-391)', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const start = Array.from(root.querySelectorAll<HTMLAnchorElement>('a')).filter(
      (link) => link.textContent.trim() === 'Começar agora',
    );
    expect(start).toHaveLength(2);
    for (const link of start) {
      expect(link.getAttribute('href')).toBe('/criar-conta');
      expect(link.classList.contains('rf-button--primary')).toBe(true);
    }
  });

  it('cita a conta nos três passos de "Começar leva poucos minutos"', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const steps = section(root, 'Começar leva poucos minutos').querySelectorAll('li');
    expect(steps).toHaveLength(3);
    expect(text(steps[0])).toContain('Você cria uma conta com e-mail e senha.');
  });

  it('mostra "Ver como funciona" como botão secundário que aponta para a seção', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const how = Array.from(root.querySelectorAll<HTMLAnchorElement>('a')).find(
      (link) => link.textContent.trim() === 'Ver como funciona',
    );
    expect(how?.classList.contains('rf-button--secondary')).toBe(true);
    expect(how?.getAttribute('href')).toBe('/#como');
  });

  it('com "Esconder valores" ligado, os exemplos continuam com os valores: não são da pessoa (T-458)', async () => {
    // Arrange
    const shown = seen(await render());
    TestBed.resetTestingModule();

    // Act
    const root = await render([amountsHiddenAs(signal(true))]);

    // Assert
    expect(seen(root)).toBe(shown);
    expect(shown).toContain('16.089');
    expect(root.textContent).not.toContain('••••');
  });

  describe('cartão de exemplo', () => {
    it('mostra os valores fixos da spec na barra de composição e no "recebe" (D-07: texto, sem conta)', async () => {
      // Arrange / Act
      const root = await render();

      // Assert
      const card = root.querySelector('rf-presentation-example');
      const content = text(card as HTMLElement);
      expect(squash(content)).toContain(squash('Se você resgatar hoje, recebe R$ 16.089,37'));
      expect(squash(content)).toContain(squash('Você colocou R$ 15.000,00'));
      expect(squash(content)).toContain(squash('Ficou para você + R$ 1.089,37'));
      expect(squash(content)).toContain(squash('Imposto de Renda − R$ 231,08'));
      expect(squash(content)).toContain(squash('IOF R$ 0,00'));
      expect(content).toContain('Exemplo com dados fictícios.');
      expect(card?.querySelector('rf-composition-bar')).not.toBeNull();
    });

    it('não usa a palavra "Rendeu" nem o rendimento antes do imposto', async () => {
      // Arrange / Act
      const root = await render();

      // Assert
      expect(text(root)).not.toContain('Rendeu');
      expect(text(root)).not.toContain('1.320,45');
    });
  });

  describe('seção do extrato', () => {
    it('compara o valor "No extrato" com o que "Você recebe"', async () => {
      // Arrange / Act
      const root = await render();

      // Assert
      const content = text(section(root, 'O extrato mostra um valor. Você recebe outro.'));
      expect(squash(content)).toContain(squash('No extrato R$ 16.320,45'));
      expect(squash(content)).toContain(squash('Você recebe R$ 16.089,37'));
      expect(content).not.toContain('Na sua mão');
    });
  });

  describe('benefícios', () => {
    it('traz os três benefícios com os textos ajustados pelo glossário', async () => {
      // Arrange / Act
      const root = await render();

      // Assert
      const benefits = section(root, 'Como o Rende ajuda você');
      expect(Array.from(benefits.querySelectorAll('h3')).map((heading) => heading.textContent.trim())).toEqual([
        'Tudo num lugar só',
        'O valor real, sem surpresa',
        'A melhor hora de resgatar',
      ]);
      const content = text(benefits);
      expect(content).toContain('usando o CDI do Banco Central e a inflação do IBGE');
      expect(content).toContain('O Rende mostra quando o imposto de cada depósito cai.');
      expect(content).not.toContain('avisa');
      expect(content).not.toContain('oficiais do Banco Central');
    });

    it('esconde os ícones do leitor de tela', async () => {
      // Arrange / Act
      const root = await render();

      // Assert
      const icons = section(root, 'Como o Rende ajuda você').querySelectorAll('svg');
      expect(icons).toHaveLength(3);
      for (const icon of Array.from(icons)) {
        expect(icon.getAttribute('aria-hidden')).toBe('true');
      }
    });
  });

  describe('passos', () => {
    it('lista os três passos numa lista ordenada, com os números escondidos do leitor de tela', async () => {
      // Arrange / Act
      const root = await render();

      // Assert
      const steps = section(root, 'Começar leva poucos minutos');
      const items = Array.from(steps.querySelectorAll('ol > li'));
      expect(items).toHaveLength(3);
      expect(items.map((item) => item.querySelector('[aria-hidden="true"]')?.textContent.trim())).toEqual([
        '01',
        '02',
        '03',
      ]);
      expect(items.map((item) => item.querySelector('h3')?.textContent.trim())).toEqual([
        'Cadastre o que você tem',
        'Registre os depósitos',
        'Acompanhe o que fica para você',
      ]);
    });
  });

  describe('dúvidas', () => {
    it('usa <details> com as três perguntas e a fonte certa dos números', async () => {
      // Arrange / Act
      const root = await render();

      // Assert
      const doubts = section(root, 'Dúvidas comuns');
      const details = Array.from(doubts.querySelectorAll('details'));
      expect(details.map((item) => item.querySelector('summary')?.firstChild?.textContent?.trim())).toEqual([
        'Preciso conectar a conta do meu banco?',
        'De onde vêm os números?',
        'O Rende me diz onde investir?',
      ]);
      expect(details.every((item) => !item.open)).toBe(true);
      expect(text(details[1])).toContain(
        'O CDI vem do Banco Central e a inflação, do IBGE. O Imposto de Renda e o IOF seguem as tabelas da Receita Federal, e os dias úteis seguem o calendário da ANBIMA.',
      );
    });

    it('esconde o sinal de mais do leitor de tela', async () => {
      // Arrange / Act
      const root = await render();

      // Assert
      const signs = Array.from(section(root, 'Dúvidas comuns').querySelectorAll('summary [aria-hidden="true"]'));
      expect(signs.map((sign) => sign.textContent.trim())).toEqual(['+', '+', '+']);
    });
  });

  describe('tom e glossário', () => {
    it('não usa "pra você", "Na sua mão" nem "Entrar"', async () => {
      // Arrange / Act
      const root = await render();

      // Assert
      const content = text(root);
      expect(content).not.toMatch(/\bpra\b/);
      expect(content).not.toContain('Na sua mão');
      expect(content).not.toContain('Entrar');
    });
  });

  describe('âncoras (T-301)', () => {
    it('dá a cada seção de destino o id e o tabindex="-1" para receber o foco', async () => {
      // Arrange / Act
      const root = await render();

      // Assert
      const how = root.querySelector('#como');
      const doubts = root.querySelector('#duvidas');
      expect(how?.tagName).toBe('SECTION');
      expect(how?.getAttribute('tabindex')).toBe('-1');
      expect(how?.querySelector('h2')?.textContent.trim()).toBe('Começar leva poucos minutos');
      expect(doubts?.tagName).toBe('SECTION');
      expect(doubts?.getAttribute('tabindex')).toBe('-1');
      expect(doubts?.querySelector('h2')?.textContent.trim()).toBe('Dúvidas comuns');
    });

    it('ao ativar "Ver como funciona" rola até a seção, sem seguir o href', async () => {
      // Arrange
      TestBed.configureTestingModule({ providers: [{ provide: SectionAnchors, useClass: FakeAnchors }] });
      const root = await render();
      const anchors = TestBed.inject(SectionAnchors) as unknown as FakeAnchors;
      const how = Array.from(root.querySelectorAll<HTMLAnchorElement>('a')).find(
        (link) => link.textContent.trim() === 'Ver como funciona',
      );
      const event = new MouseEvent('click', { bubbles: true, cancelable: true });

      // Act
      how?.dispatchEvent(event);

      // Assert
      expect(anchors.visited).toEqual(['como']);
      expect(event.defaultPrevented).toBe(true);
    });

    it.each([
      { name: 'Ctrl+clique', init: { ctrlKey: true } },
      { name: 'Cmd+clique', init: { metaKey: true } },
      { name: 'Shift+clique', init: { shiftKey: true } },
      { name: 'Alt+clique', init: { altKey: true } },
      { name: 'clique do meio', init: { button: 1 } },
    ])('$name em "Ver como funciona" não é interceptado: o navegador abre a nova aba (QA-W5-B04)', async ({ init }) => {
      // Arrange
      TestBed.configureTestingModule({ providers: [{ provide: SectionAnchors, useClass: FakeAnchors }] });
      const root = await render();
      const anchors = TestBed.inject(SectionAnchors) as unknown as FakeAnchors;
      const how = Array.from(root.querySelectorAll<HTMLAnchorElement>('a')).find(
        (link) => link.textContent.trim() === 'Ver como funciona',
      );
      const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });

      // Act
      how?.dispatchEvent(event);

      // Assert
      expect(event.defaultPrevented).toBe(false);
      expect(anchors.visited).toEqual([]);
    });

    it.each(['como', 'duvidas'])(
      'aberta direto em /#%s, depois da primeira renderização rola até a seção',
      async (id) => {
        // Arrange
        const providers: Provider[] = [
          { provide: SectionAnchors, useClass: FakeAnchors },
          { provide: ActivatedRoute, useValue: { snapshot: { fragment: id } } },
        ];

        // Act
        await render(providers);

        // Assert
        const anchors = TestBed.inject(SectionAnchors) as unknown as FakeAnchors;
        expect(anchors.visited).toEqual([id]);
      },
    );

    it('aberta sem fragmento não rola para seção nenhuma', async () => {
      // Arrange
      TestBed.configureTestingModule({ providers: [{ provide: SectionAnchors, useClass: FakeAnchors }] });

      // Act
      await render();

      // Assert
      const anchors = TestBed.inject(SectionAnchors) as unknown as FakeAnchors;
      expect(anchors.visited).toEqual([]);
    });

    it('leva o foco à seção "Começar leva poucos minutos" com o serviço de verdade', async () => {
      // Arrange
      const root = await render();
      document.body.append(root);
      const target = root.querySelector<HTMLElement>('#como');
      const how = Array.from(root.querySelectorAll<HTMLAnchorElement>('a')).find(
        (link) => link.textContent.trim() === 'Ver como funciona',
      );
      if (target) {
        target.scrollIntoView = () => undefined;
      }

      // Act
      how?.click();

      // Assert
      expect(document.activeElement).toBe(target);
      root.remove();
    });
  });
});
