import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PROJECT_NUMBERS, type ProjectNumbers } from '../data/project-numbers';
import { AboutPage } from './about-page';

/** Valores fixos, diferentes dos reais: provam que a tela mostra o token e não um número escrito no código. */
const NUMBERS: ProjectNumbers = {
  generatedAt: '2026-03-04',
  apiTests: 1234,
  apiMutationScore: '91,23',
  webTests: 567,
  designSystemComponents: 9,
};

describe('AboutPage', () => {
  async function render(numbers: ProjectNumbers = NUMBERS): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PROJECT_NUMBERS, useValue: numbers },
      ],
    });
    const fixture = TestBed.createComponent(AboutPage);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function text(element: Element): string {
    return element.textContent.replace(/\s+/g, ' ').trim();
  }

  function section(root: HTMLElement, headingText: string): HTMLElement {
    const heading = Array.from(root.querySelectorAll('h2')).find((item) => text(item) === headingText);
    const found = heading?.closest('section');
    if (!found) {
      throw new Error(`Seção "${headingText}" não encontrada.`);
    }
    return found;
  }

  function cards(root: HTMLElement): string[] {
    return Array.from(root.querySelectorAll('[aria-label="Números do projeto"] li')).map((item) =>
      Array.from(item.querySelectorAll('p'))
        .map((paragraph) => text(paragraph))
        .join(' '),
    );
  }

  it('T-303 mostra os números do token e a data da geração', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    expect(cards(root)).toEqual([
      '1.234 testes automatizados na API',
      '91,23% de mutation score do Domain na API (Stryker.NET)',
      '567 testes automatizados no front',
      '9 componentes no design system',
    ]);
    expect(text(root)).toContain('Números das fases concluídas até 04/03/2026.');
  });

  it('muda os números e a data quando o token muda', async () => {
    // Arrange / Act
    const root = await render({
      generatedAt: '2027-01-31',
      apiTests: 2000,
      apiMutationScore: '95,00',
      webTests: 1000,
      designSystemComponents: 20,
    });

    // Assert
    expect(cards(root)).toEqual([
      '2.000 testes automatizados na API',
      '95,00% de mutation score do Domain na API (Stryker.NET)',
      '1.000 testes automatizados no front',
      '20 componentes no design system',
    ]);
    expect(text(root)).toContain('Números das fases concluídas até 31/01/2027.');
  });

  it('não chama a API', async () => {
    // Arrange
    const root = await render();

    // Act
    const httpMock = TestBed.inject(HttpTestingController);

    // Assert
    expect(root.querySelector('h1')).not.toBeNull();
    httpMock.expectNone(() => true);
    httpMock.verify();
  });

  it('tem um só <h1>, "Como o Rende foi feito", e o rótulo "Sobre o projeto" fora dos títulos', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const headings = root.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(text(headings[0])).toBe('Como o Rende foi feito');
    const label = Array.from(root.querySelectorAll('p')).find((item) => text(item) === 'Sobre o projeto');
    expect(label).toBeDefined();
  });

  it('organiza a página nas seções do artboard, na ordem', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const titles = Array.from(root.querySelectorAll('h2')).map((heading) => text(heading));
    expect(titles).toEqual(['Arquitetura', 'Decisões que valem contar', 'Como cada fase é feita', 'Entrega']);
  });

  it('mostra o "± R$ 0,01" como texto em "Decisões que valem contar", e não nos cartões de números', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const decisions = section(root, 'Decisões que valem contar');
    expect(decisions.textContent).toContain('±\u00a0R$\u00a00,01');
    expect(text(decisions)).toContain('Calculadora do Cidadão');
    expect(cards(root).join(' ')).not.toContain('R$');
  });

  it('diz que a projeção supõe o CDI e a inflação mais recentes', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const decisions = text(section(root, 'Decisões que valem contar'));
    expect(decisions).toContain('Projeção honesta');
    expect(decisions).toContain('supõe o CDI e a inflação mais recentes');
    expect(decisions).not.toContain('CDI de hoje');
  });

  it('só descreve o que existe: a Entrega cita a AWS com Terraform validada em emulador, sem dizer que está no ar', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const delivery = text(section(root, 'Entrega'));
    expect(delivery).toContain('Infraestrutura na AWS com Terraform, validada em emulador');
    expect(delivery.toLowerCase()).not.toMatch(/no ar|em produção|publicad[oa] na aws/);
    expect(delivery.toLowerCase()).not.toContain('nginx');
  });

  it('a Entrega conta que o Docker Compose sobe a API, o login e um banco para cada um', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const items = Array.from(section(root, 'Entrega').querySelectorAll('li')).map((item) => text(item));
    expect(items).toContain('O Docker Compose sobe a API, o login e um PostgreSQL para cada um');
  });

  it('o desenho da arquitetura tem o login, em .NET 10, com o banco dele', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const flows = Array.from(section(root, 'Arquitetura').querySelectorAll('ol')).map((flow) =>
      Array.from(flow.querySelectorAll('li')).map((node) =>
        Array.from(node.querySelectorAll('p'))
          .map((paragraph) => text(paragraph))
          .join(': '),
      ),
    );
    expect(flows).toContainEqual([
      'Login .NET 10: contas, sessão e o token que a API confere',
      'PostgreSQL 16: banco só das contas',
    ]);
  });

  it('abre sem dizer para quem o front é feito', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const lead = text(root.querySelector('.rf-about__lead') as HTMLElement);
    expect(lead).toContain('e um front em Angular 22.');
    expect(lead).not.toContain('mercado financeiro');
  });

  it('mostra as cinco etapas de cada fase numa lista ordenada', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const items = section(root, 'Como cada fase é feita').querySelectorAll('ol > li');
    expect(items).toHaveLength(5);
    expect(text(items[0])).toBe('A especificação muda antes do código');
    expect(text(items[2])).toBe('Os testes vêm antes da implementação');
  });

  it('liga os dois repositórios no GitHub', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const links = Array.from(root.querySelectorAll('a')).map((link) => [text(link), link.getAttribute('href')]);
    expect(links).toContainEqual(['Ver a API no GitHub', 'https://github.com/matheuscardosolazzarini/renda-fixa-api']);
    expect(links).toContainEqual([
      'Ver o front no GitHub',
      'https://github.com/matheuscardosolazzarini/renda-fixa-web',
    ]);
  });

  it('a seta do fluxo da arquitetura é só desenho, escondida do leitor de tela', async () => {
    // Arrange / Act
    const root = await render();

    // Assert
    const arrows = section(root, 'Arquitetura').querySelectorAll('svg');
    expect(arrows.length).toBeGreaterThan(0);
    expect(Array.from(arrows).every((arrow) => arrow.getAttribute('aria-hidden') === 'true')).toBe(true);
  });
});
