import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SESSION_LOCKS } from '../../session/session-lock';
import { FakeLocks } from '../../session/testing/session-fakes';
import { NOT_FOUND_DATA } from '../not-found-data';
import { PUBLIC_LAYOUT_DATA } from '../public-layout';
import { SectionAnchors } from '../section-anchors';
import { Shell } from './shell';

@Component({ selector: 'rf-fake-page', template: '<h1>Página falsa</h1>' })
class FakePage {}

describe('Shell', () => {
  // A marca depende da sessão (W8). Sem isto, o jsdom (sem Web Locks) deixaria a pessoa fora da conta; aqui a
  // conferência fica sem resposta, e o cabeçalho é o de quem usa o app.
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SESSION_LOCKS, useValue: new FakeLocks() },
      ],
    });
  });

  function links(root: HTMLElement): HTMLAnchorElement[] {
    const navigation = root.querySelector('nav[aria-label="Principal"]');
    return Array.from(navigation?.querySelectorAll('a') ?? []);
  }

  // O nome completo do item, sem o rótulo curto que o rf-nav também renderiza (ele só aparece no celular).
  function fullLabel(link: HTMLAnchorElement): string {
    return link.querySelector('.rf-nav__label')?.textContent.trim() ?? '';
  }

  function currentLinks(root: HTMLElement): string[] {
    return links(root)
      .filter((link) => link.getAttribute('aria-current') === 'page')
      .map((link) => fullLabel(link));
  }

  function provideFakeRoutes(): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            component: Shell,
            children: [
              { path: '', pathMatch: 'full', component: FakePage, data: PUBLIC_LAYOUT_DATA },
              { path: 'inicio', component: FakePage },
              { path: 'investimentos', component: FakePage },
              { path: 'depositos/novo', component: FakePage },
            ],
          },
        ]),
      ],
    });
  }

  async function renderShell(): Promise<HTMLElement> {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Shell);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('mostra a navegação "Principal" com os quatro links, cada um com o destino certo (T-19)', async () => {
    // Arrange / Act
    const root = await renderShell();

    // Assert
    const found = links(root).map((link) => [fullLabel(link), link.getAttribute('href')]);
    expect(found).toEqual([
      ['Início', '/inicio'],
      ['Meus investimentos', '/investimentos'],
      ['Depósitos', '/depositos'],
      ['CDI e inflação', '/cdi-e-inflacao'],
    ]);
  });

  it('organiza a tela em cabeçalho com o nome do app, navegação e conteúdo principal', async () => {
    // Arrange / Act
    const root = await renderShell();

    // Assert
    expect(root.querySelector('header')?.textContent).toContain('Rende');
    expect(root.querySelectorAll('h1')).toHaveLength(0);
    expect(root.querySelectorAll('main')).toHaveLength(1);
  });

  it('marca com aria-current="page" só o link da rota ativa (T-22)', async () => {
    // Arrange
    provideFakeRoutes();

    // Act
    const harness = await RouterTestingHarness.create('/investimentos');

    // Assert
    expect(currentLinks(harness.routeNativeElement as HTMLElement)).toEqual(['Meus investimentos']);
  });

  it('move o aria-current para o link da nova rota quando o usuário navega (T-22)', async () => {
    // Arrange
    provideFakeRoutes();
    const harness = await RouterTestingHarness.create('/inicio');

    // Act
    await harness.navigateByUrl('/investimentos');

    // Assert
    expect(currentLinks(harness.routeNativeElement as HTMLElement)).toEqual(['Meus investimentos']);
  });

  it('usa os quatro itens do P1 no rf-nav, com o rótulo curto "Investimentos" em Meus investimentos', async () => {
    // Arrange / Act
    const root = await renderShell();

    // Assert
    const shortLabels = links(root).map(
      (link) => link.querySelector('.rf-nav__short-label')?.textContent.trim() ?? null,
    );
    expect(shortLabels).toEqual([null, 'Investimentos', null, null]);
  });

  it('mostra o link da marca com o nome acessível "Rende", destino /inicio e o símbolo escondido do leitor (T-65)', async () => {
    // Arrange / Act
    const root = await renderShell();

    // Assert
    const brand = root.querySelector<HTMLAnchorElement>('header a.rf-shell__brand');
    const symbol = brand?.querySelector('svg');
    expect(brand?.textContent.trim()).toBe('Rende');
    expect(brand?.getAttribute('href')).toBe('/inicio');
    expect(symbol?.getAttribute('aria-hidden')).toBe('true');
    expect(symbol?.querySelectorAll('rect')).toHaveLength(2);
  });

  it('mostra no rodapé o link "Como esse projeto foi feito" para /sobre-o-projeto, e nada além dele, nas rotas do app (T-66)', async () => {
    // Arrange / Act
    const root = await renderShell();

    // Assert
    const footer = root.querySelector('footer');
    const footerLinks = Array.from(footer?.querySelectorAll('a') ?? []);
    expect(footerLinks.map((link) => [link.textContent.trim(), link.getAttribute('href')])).toEqual([
      ['Como esse projeto foi feito', '/sobre-o-projeto'],
    ]);
    expect(footer?.textContent.trim()).toBe('Como esse projeto foi feito');
  });

  it('põe o link "Pular para o conteúdo" antes do cabeçalho, apontando para o main (T-66)', async () => {
    // Arrange / Act
    const root = await renderShell();

    // Assert
    const skip = root.querySelector<HTMLAnchorElement>('a.rf-shell__skip');
    const main = root.querySelector('main');
    const header = root.querySelector('header');
    expect(skip?.textContent.trim()).toBe('Pular para o conteúdo');
    expect(skip?.getAttribute('href')).toBe('/#conteudo');
    expect(main?.id).toBe('conteudo');
    expect(skip && header ? skip.compareDocumentPosition(header) & Node.DOCUMENT_POSITION_FOLLOWING : 0).not.toBe(0);
  });

  it('aponta o link "Pular para o conteúdo" para o conteúdo da rota atual, não para a raiz (QA-W2-04)', async () => {
    // Arrange
    provideFakeRoutes();

    // Act
    const harness = await RouterTestingHarness.create('/investimentos');

    // Assert
    const skip = (harness.routeNativeElement as HTMLElement).querySelector('a.rf-shell__skip');
    expect(skip?.getAttribute('href')).toBe('/investimentos#conteudo');
  });

  it('acompanha a rota no href do link "Pular para o conteúdo" quando o usuário navega (QA-W2-04)', async () => {
    // Arrange
    provideFakeRoutes();
    const harness = await RouterTestingHarness.create('/inicio');

    // Act
    await harness.navigateByUrl('/investimentos');

    // Assert
    const skip = (harness.routeNativeElement as HTMLElement).querySelector('a.rf-shell__skip');
    expect(skip?.getAttribute('href')).toBe('/investimentos#conteudo');
  });

  it('mantém o foco no main ao ativar o link "Pular para o conteúdo" numa rota funda, sem seguir o href (QA-W2-04)', async () => {
    // Arrange
    provideFakeRoutes();
    const harness = await RouterTestingHarness.create('/investimentos');
    const root = harness.routeNativeElement as HTMLElement;
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });

    // Act
    root.querySelector<HTMLAnchorElement>('a.rf-shell__skip')?.dispatchEvent(event);

    // Assert
    expect(document.activeElement).toBe(root.querySelector('main'));
    expect(event.defaultPrevented).toBe(true);
  });

  it('leva o foco ao main quando o link "Pular para o conteúdo" é ativado, sem seguir o href', async () => {
    // Arrange
    const root = await renderShell();
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });

    // Act
    root.querySelector<HTMLAnchorElement>('a.rf-shell__skip')?.dispatchEvent(event);

    // Assert
    expect(document.activeElement).toBe(root.querySelector('main'));
    expect(event.defaultPrevented).toBe(true);
  });

  describe('?data= na navegação (UI-08, T-138)', () => {
    function hrefs(root: HTMLElement): Record<string, string | null> {
      return Object.fromEntries(links(root).map((link) => [fullLabel(link), link.getAttribute('href')]));
    }

    function brandHref(root: HTMLElement): string | null {
      return root.querySelector('header a.rf-shell__brand')?.getAttribute('href') ?? null;
    }

    it('leva o ?data= atual nas abas Início e Meus investimentos e na marca, e não nas outras duas', async () => {
      // Arrange
      provideFakeRoutes();

      // Act
      const harness = await RouterTestingHarness.create('/inicio?data=2026-10-30');
      const root = harness.routeNativeElement as HTMLElement;

      // Assert
      expect(hrefs(root)).toEqual({
        Início: '/inicio?data=2026-10-30',
        'Meus investimentos': '/investimentos?data=2026-10-30',
        Depósitos: '/depositos',
        'CDI e inflação': '/cdi-e-inflacao',
      });
      expect(brandHref(root)).toBe('/inicio?data=2026-10-30');
    });

    it('acompanha o ?data= quando a pessoa troca a data e some quando a data sai da URL', async () => {
      // Arrange
      provideFakeRoutes();
      const harness = await RouterTestingHarness.create('/inicio?data=2026-10-30');
      const root = harness.routeNativeElement as HTMLElement;

      // Act
      await harness.navigateByUrl('/inicio?data=2026-09-01');
      const changed = hrefs(root)['Início'];
      await harness.navigateByUrl('/inicio');

      // Assert
      expect(changed).toBe('/inicio?data=2026-09-01');
      expect(hrefs(root)['Início']).toBe('/inicio');
      expect(brandHref(root)).toBe('/inicio');
    });

    it('ignora um ?data= fora do formato aaaa-mm-dd', async () => {
      // Arrange
      provideFakeRoutes();

      // Act
      const harness = await RouterTestingHarness.create('/inicio?data=30-10-2026');
      const root = harness.routeNativeElement as HTMLElement;

      // Assert
      expect(hrefs(root)['Início']).toBe('/inicio');
      expect(brandHref(root)).toBe('/inicio');
    });
  });

  it('T-259 não leva ?dataDoDeposito= às abas Início e Meus investimentos', async () => {
    // Arrange
    provideFakeRoutes();

    // Act
    const harness = await RouterTestingHarness.create('/depositos/novo?dataDoDeposito=2026-11-03');
    const root = harness.routeNativeElement as HTMLElement;

    // Assert
    expect(links(root).map((link) => [fullLabel(link), link.getAttribute('href')])).toContainEqual([
      'Início',
      '/inicio',
    ]);
    expect(links(root).map((link) => [fullLabel(link), link.getAttribute('href')])).toContainEqual([
      'Meus investimentos',
      '/investimentos',
    ]);
  });

  describe('cabeçalho e rodapé da Apresentação (T-300)', () => {
    class FakeAnchors {
      readonly visited: string[] = [];

      go(id: string): void {
        this.visited.push(id);
      }
    }

    function publicNavigation(root: HTMLElement): HTMLElement | null {
      return root.querySelector('nav[aria-label="Nesta página"]');
    }

    function headerLinks(root: HTMLElement): [string, string | null][] {
      return Array.from(root.querySelectorAll<HTMLAnchorElement>('header a')).map((link) => [
        link.textContent.trim(),
        link.getAttribute('href'),
      ]);
    }

    function headerLink(root: HTMLElement, text: string): HTMLAnchorElement | undefined {
      return Array.from(root.querySelectorAll<HTMLAnchorElement>('header a')).find(
        (link) => link.textContent.trim() === text,
      );
    }

    it('em / troca as abas do app pela marca para /, os links da página e "Abrir o Rende" para /inicio', async () => {
      // Arrange
      provideFakeRoutes();

      // Act
      const harness = await RouterTestingHarness.create('/');
      const root = harness.routeNativeElement as HTMLElement;

      // Assert
      expect(root.querySelector('nav[aria-label="Principal"]')).toBeNull();
      expect(headerLinks(root)).toEqual([
        ['Rende', '/'],
        ['Como funciona', '/#como'],
        ['Dúvidas', '/#duvidas'],
        ['Abrir o Rende', '/inicio'],
      ]);
      expect(
        Array.from(publicNavigation(root)?.querySelectorAll('a') ?? []).map((link) => link.textContent.trim()),
      ).toEqual(['Como funciona', 'Dúvidas', 'Abrir o Rende']);
    });

    it('já na primeira navegação para / (a URL que o roteador tinha antes) usa o cabeçalho público', async () => {
      // Arrange
      provideFakeRoutes();
      const fixture = TestBed.createComponent(Shell);
      const root = fixture.nativeElement as HTMLElement;
      await fixture.whenStable();

      // Act
      await TestBed.inject(Router).navigateByUrl('/');
      await fixture.whenStable();

      // Assert
      expect(publicNavigation(root)).not.toBeNull();
      expect(links(root)).toHaveLength(0);
    });

    it('nasce com o cabeçalho público na raiz, antes de a primeira navegação terminar, para nada pular de lugar', () => {
      // Arrange
      TestBed.configureTestingModule({
        providers: [provideRouter([{ path: '', pathMatch: 'full', data: PUBLIC_LAYOUT_DATA, children: [] }])],
      });

      // Act
      const fixture = TestBed.createComponent(Shell);
      fixture.detectChanges();

      // Assert
      const root = fixture.nativeElement as HTMLElement;
      expect(publicNavigation(root)).not.toBeNull();
      expect(links(root)).toHaveLength(0);
    });

    it('em / mostra "Abrir o Rende" como botão secundário', async () => {
      // Arrange
      provideFakeRoutes();

      // Act
      const harness = await RouterTestingHarness.create('/');
      const root = harness.routeNativeElement as HTMLElement;

      // Assert
      expect(headerLink(root, 'Abrir o Rende')?.classList.contains('rf-button--secondary')).toBe(true);
    });

    it('nas outras rotas mantém as abas, a marca para /inicio e nenhuma navegação "Nesta página"', async () => {
      // Arrange
      provideFakeRoutes();

      // Act
      const harness = await RouterTestingHarness.create('/inicio');
      const root = harness.routeNativeElement as HTMLElement;

      // Assert
      expect(links(root)).toHaveLength(4);
      expect(publicNavigation(root)).toBeNull();
      expect(root.querySelector('header a.rf-shell__brand')?.getAttribute('href')).toBe('/inicio');
      expect(headerLink(root, 'Abrir o Rende')).toBeUndefined();
    });

    it('troca o cabeçalho quando a pessoa sai da Apresentação e quando volta a ela', async () => {
      // Arrange
      provideFakeRoutes();
      const harness = await RouterTestingHarness.create('/');
      const root = harness.routeNativeElement as HTMLElement;

      // Act
      await harness.navigateByUrl('/investimentos');
      const inApp = [links(root).length, publicNavigation(root) === null];
      await harness.navigateByUrl('/');

      // Assert
      expect(inApp).toEqual([4, true]);
      expect(publicNavigation(root)).not.toBeNull();
      expect(links(root)).toHaveLength(0);
    });

    it('em / o rodapé tem a frase de recomendação antes do link para a Sobre o projeto', async () => {
      // Arrange
      provideFakeRoutes();

      // Act
      const harness = await RouterTestingHarness.create('/');
      const footer = (harness.routeNativeElement as HTMLElement).querySelector('footer');

      // Assert
      expect(Array.from(footer?.querySelectorAll('span, a') ?? []).map((item) => item.textContent.trim())).toEqual([
        'Rende não é recomendação de investimento.',
        'Como esse projeto foi feito',
      ]);
      expect(Array.from(footer?.querySelectorAll('a') ?? []).map((link) => link.getAttribute('href'))).toEqual([
        '/sobre-o-projeto',
      ]);
    });

    it('nas outras rotas o rodapé continua só com o link, sem a frase de recomendação', async () => {
      // Arrange
      provideFakeRoutes();

      // Act
      const harness = await RouterTestingHarness.create('/investimentos');
      const footer = (harness.routeNativeElement as HTMLElement).querySelector('footer');

      // Assert
      expect(footer?.textContent.trim()).toBe('Como esse projeto foi feito');
    });

    it('em / mantém o "Pular para o conteúdo" antes do cabeçalho', async () => {
      // Arrange
      provideFakeRoutes();

      // Act
      const harness = await RouterTestingHarness.create('/');
      const root = harness.routeNativeElement as HTMLElement;

      // Assert
      const skip = root.querySelector('a.rf-shell__skip');
      expect(skip?.textContent.trim()).toBe('Pular para o conteúdo');
      expect(skip?.getAttribute('href')).toBe('/#conteudo');
    });

    it.each([
      { name: 'Ctrl+clique', init: { ctrlKey: true } },
      { name: 'Cmd+clique', init: { metaKey: true } },
      { name: 'Shift+clique', init: { shiftKey: true } },
      { name: 'Alt+clique', init: { altKey: true } },
      { name: 'clique do meio', init: { button: 1 } },
    ])('$name em "Como funciona" e "Dúvidas" não é interceptado (QA-W5-B04)', async ({ init }) => {
      // Arrange
      TestBed.configureTestingModule({ providers: [{ provide: SectionAnchors, useClass: FakeAnchors }] });
      provideFakeRoutes();
      const harness = await RouterTestingHarness.create('/');
      const root = harness.routeNativeElement as HTMLElement;
      const anchors = TestBed.inject(SectionAnchors) as unknown as FakeAnchors;
      const how = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
      const doubts = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });

      // Act
      headerLink(root, 'Como funciona')?.dispatchEvent(how);
      headerLink(root, 'Dúvidas')?.dispatchEvent(doubts);

      // Assert
      expect(anchors.visited).toEqual([]);
      expect([how.defaultPrevented, doubts.defaultPrevented]).toEqual([false, false]);
    });

    it('ao ativar "Como funciona" e "Dúvidas" rola até a seção, sem seguir o href (T-301)', async () => {
      // Arrange
      TestBed.configureTestingModule({ providers: [{ provide: SectionAnchors, useClass: FakeAnchors }] });
      provideFakeRoutes();
      const harness = await RouterTestingHarness.create('/');
      const root = harness.routeNativeElement as HTMLElement;
      const anchors = TestBed.inject(SectionAnchors) as unknown as FakeAnchors;
      const how = new MouseEvent('click', { bubbles: true, cancelable: true });
      const doubts = new MouseEvent('click', { bubbles: true, cancelable: true });

      // Act
      headerLink(root, 'Como funciona')?.dispatchEvent(how);
      headerLink(root, 'Dúvidas')?.dispatchEvent(doubts);

      // Assert
      expect(anchors.visited).toEqual(['como', 'duvidas']);
      expect([how.defaultPrevented, doubts.defaultPrevented]).toEqual([true, true]);
    });
  });

  describe('página não encontrada (QA-W5-B09)', () => {
    function provideRoutesWithNotFound(): void {
      TestBed.configureTestingModule({
        providers: [
          provideRouter([
            {
              path: '',
              component: Shell,
              children: [
                { path: 'cdi-e-inflacao', component: FakePage },
                { path: 'investimentos', component: FakePage },
                { path: 'investimentos/:id', component: FakePage },
                { path: '**', component: FakePage, data: NOT_FOUND_DATA },
              ],
            },
          ]),
        ],
      });
    }

    it('não marca nenhuma aba como atual em /cdi-e-inflacao/x', async () => {
      // Arrange
      provideRoutesWithNotFound();

      // Act
      const harness = await RouterTestingHarness.create('/cdi-e-inflacao/x');

      // Assert
      expect(currentLinks(harness.routeNativeElement as HTMLElement)).toEqual([]);
    });

    it('não marca nenhuma aba como atual em /investimentos/x/y', async () => {
      // Arrange
      provideRoutesWithNotFound();

      // Act
      const harness = await RouterTestingHarness.create('/investimentos/x/y');

      // Assert
      expect(currentLinks(harness.routeNativeElement as HTMLElement)).toEqual([]);
    });

    it('volta a marcar a aba quando a pessoa sai da página não encontrada', async () => {
      // Arrange
      provideRoutesWithNotFound();
      const harness = await RouterTestingHarness.create('/cdi-e-inflacao/x');

      // Act
      await harness.navigateByUrl('/cdi-e-inflacao');

      // Assert
      expect(currentLinks(harness.routeNativeElement as HTMLElement)).toEqual(['CDI e inflação']);
    });

    it('continua marcando "Meus investimentos" numa rota funda que existe (o Detalhe)', async () => {
      // Arrange
      provideRoutesWithNotFound();

      // Act
      const harness = await RouterTestingHarness.create('/investimentos/abc');

      // Assert
      expect(currentLinks(harness.routeNativeElement as HTMLElement)).toEqual(['Meus investimentos']);
    });
  });
});
