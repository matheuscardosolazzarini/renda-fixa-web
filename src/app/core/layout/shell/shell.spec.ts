import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Shell } from './shell';

@Component({ selector: 'rf-fake-page', template: '<h1>Página falsa</h1>' })
class FakePage {}

describe('Shell', () => {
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

  it('mostra no rodapé o link "Como esse projeto foi feito" para /sobre-o-projeto, e nada além dele (T-66)', async () => {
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
});
