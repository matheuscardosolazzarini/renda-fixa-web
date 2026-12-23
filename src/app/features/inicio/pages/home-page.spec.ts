import { LiveAnnouncer } from '@angular/cdk/a11y';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { components } from '../../../api/schema';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { errorEnvelope, successEnvelope } from '../../../core/http/testing/envelopes';
import {
  examplePortfolioSummary,
  examplePortfolioSummaryWithTwoAssets,
} from '../../../core/portfolio/testing/portfolio-fixtures';
import { TODAY } from '../../../core/time/today-in-sao-paulo';
import { HomePage } from './home-page';

type PortfolioSummaryResponse = components['schemas']['PortfolioSummaryResponse'];

@Component({ selector: 'rf-fake-detail', template: '<h1>Detalhe</h1>' })
class FakeDetail {}

const SUMMARY_PATH = '/api/Portfolio/summary';
const NBSP = ' ';
const CDB_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';
const TREASURY_ID = '9c1d7a52-3b64-4e08-a1f5-6d2b8e0c4f37';

/** Valor de moeda como o formatador o escreve (com U+00A0 entre "R$" e o número). */
function money(value: string): string {
  return `R$${NBSP}${value}`;
}

function emptySummary(referenceDate = '2026-11-30'): PortfolioSummaryResponse {
  return {
    totalInvestedAmount: 0,
    totalGrossAmount: 0,
    totalGrossYield: 0,
    totalTaxAmount: 0,
    totalIofAmount: 0,
    totalNetAmount: 0,
    positionCount: 0,
    byAssetType: [],
    referenceDate,
    positions: [],
    isProjected: false,
    totalNetYield: 0,
    byAsset: [],
  };
}

describe('HomePage', () => {
  let httpMock: HttpTestingController;
  let router: Router;
  let today: string;

  beforeEach(() => {
    today = '2026-11-30';
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'inicio', component: HomePage },
            { path: 'investimentos/:id', component: FakeDetail },
          ],
          withComponentInputBinding(),
        ),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
        { provide: TODAY, useValue: () => today },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  /** Normaliza só espaço de quebra de linha: o U+00A0 do formatador fica como está. */
  function text(element: Element | null): string {
    return (element?.textContent ?? '').replace(/[ \t\r\n]+/g, ' ').trim();
  }

  function summaryRequest(): TestRequest {
    return httpMock.expectOne((req) => req.url === SUMMARY_PATH);
  }

  async function open(url: string): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await harness.fixture.whenStable();
    return { harness, root: harness.routeNativeElement as HTMLElement };
  }

  async function openLoaded(
    url: string,
    summary: PortfolioSummaryResponse = examplePortfolioSummary(),
  ): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const opened = await open(url);
    summaryRequest().flush(successEnvelope(summary));
    await opened.harness.fixture.whenStable();
    return opened;
  }

  async function respond(
    harness: RouterTestingHarness,
    summary: PortfolioSummaryResponse,
    request = summaryRequest(),
  ): Promise<void> {
    request.flush(successEnvelope(summary));
    await harness.fixture.whenStable();
  }

  function dateInput(root: HTMLElement): HTMLInputElement {
    const input = root.querySelector<HTMLInputElement>('input[type="date"]');
    if (!input) {
      throw new Error('O campo de data não existe.');
    }
    return input;
  }

  function submitDate(input: HTMLInputElement, date: string): void {
    input.value = date;
    input.closest('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }

  function headline(root: HTMLElement): string {
    return text(root.querySelector('rf-amount .rf-amount__label'));
  }

  function spokenAmount(root: HTMLElement): string {
    return text(root.querySelector('rf-amount .cdk-visually-hidden'));
  }

  function cards(root: HTMLElement): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>('li'));
  }

  function linkNamed(root: HTMLElement, name: string): HTMLAnchorElement | undefined {
    return Array.from(root.querySelectorAll('a')).find((link) => text(link) === name);
  }

  function buttonNamed(root: HTMLElement, name: string): HTMLButtonElement | undefined {
    return Array.from(root.querySelectorAll('button')).find((button) => text(button) === name);
  }

  /** O rótulo "recebe" e o valor que o leitor de tela ouve no cartão. */
  function receives(card: HTMLElement): string[] {
    return [text(card.querySelector('.rf-amount__label')), text(card.querySelector('rf-amount .cdk-visually-hidden'))];
  }

  /** O rótulo "ficou para você" e o valor visível, com o sinal. */
  function gains(card: HTMLElement): string[] {
    return [
      text(card.querySelector('.rf-investment-card__gain-label')),
      text(card.querySelector('.rf-investment-card__gain-value')),
    ];
  }

  function noticeTexts(root: HTMLElement): string[] {
    return Array.from(root.querySelectorAll('rf-notice.rf-notice--info')).map((notice) => text(notice));
  }

  describe('com dados (CA-01)', () => {
    it('T-126 mostra recebe, colocou, ficou para você, Imposto de Renda e IOF do consolidado de fixture', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio');

      // Assert
      expect(headline(root)).toBe('Se você resgatar tudo hoje, recebe');
      expect(spokenAmount(root)).toBe(money('1.085,39'));
      expect(text(root.querySelector('.rf-home-summary__support'))).toBe(
        `Você colocou ${money('1.000,00')} e ficou para você ${money('85,39')}, já sem o imposto.`,
      );
      const legend = Array.from(root.querySelectorAll('.rf-composition-bar__item')).map((item) => [
        text(item.querySelector('dt')),
        text(item.querySelector('dd')),
      ]);
      expect(legend).toEqual([
        ['Você colocou', money('1.000,00')],
        ['Ficou para você', `+${NBSP}${money('85,39')}`],
        ['Imposto de Renda', `−${NBSP}${money('18,11')}`],
        ['IOF', money('0,00')],
      ]);
      expect(Array.from(root.querySelectorAll('h2')).map((heading) => text(heading))).toEqual([
        'Para onde vai o seu dinheiro',
        'Seus investimentos',
      ]);
    });

    it('mostra os botões "Cadastrar investimento" e "Registrar depósito"', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio');

      // Assert
      expect(linkNamed(root, 'Cadastrar investimento')?.getAttribute('href')).toBe('/investimentos/novo');
      expect(linkNamed(root, 'Registrar depósito')?.getAttribute('href')).toBe('/depositos/novo');
    });

    it('com totalNetYield negativo troca a frase e mostra o valor sem sinal', async () => {
      // Arrange
      const summary = { ...examplePortfolioSummary(), totalNetYield: -85.39, totalNetAmount: 914.61 };

      // Act
      const { root } = await openLoaded('/inicio', summary);

      // Assert
      expect(text(root.querySelector('.rf-home-summary__support'))).toBe(
        `Você colocou ${money('1.000,00')} e, já sem o imposto, perdeu ${money('85,39')}.`,
      );
    });
  });

  describe('lista de investimentos (CA-01)', () => {
    it('T-127 mostra um cartão por item de byAsset, com o nome como link para o Detalhe com ?data=', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio?data=2026-11-30', examplePortfolioSummaryWithTwoAssets());

      // Assert
      const items = cards(root);
      expect(items).toHaveLength(2);
      const links = items.map((item) => item.querySelector('a'));
      expect(links.map((link) => text(link))).toEqual(['Tesouro IPCA+ 2035', 'QA-01 CDB XYZ 100% CDI']);
      expect(links.map((link) => link?.getAttribute('href'))).toEqual([
        `/investimentos/${TREASURY_ID}?data=2026-11-30`,
        `/investimentos/${CDB_ID}?data=2026-11-30`,
      ]);
    });

    it('T-127 cada cartão tem "recebe" e "ficou para você" visíveis, com o valor do investimento', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio', examplePortfolioSummaryWithTwoAssets());

      // Assert
      const [treasury, cdb] = cards(root);
      expect(receives(treasury)).toEqual(['recebe', `cerca de ${money('2.124,61')} (veja a nota)`]);
      expect(gains(treasury)).toEqual(['ficou para você', `cerca de +${NBSP}${money('124,61')}`]);
      expect(receives(cdb)).toEqual(['recebe', money('1.085,39')]);
      expect(gains(cdb)).toEqual(['ficou para você', `+${NBSP}${money('85,39')}`]);
    });

    it('não leva ?data= no link do cartão quando a URL não tem data', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio');

      // Assert
      expect(cards(root)[0].querySelector('a')?.getAttribute('href')).toBe(`/investimentos/${CDB_ID}`);
    });

    it('mostra a descrição do investimento e "vence em" com a data', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio');

      // Assert
      expect(text(cards(root)[0])).toContain('CDB · 100% do CDI · vence em 01/06/2027');
    });

    it('mostra "venceu em" quando o vencimento é anterior ou igual à data usada', async () => {
      // Arrange
      const summary = examplePortfolioSummary();
      const position = summary.positions?.[0];
      if (!position?.asset) {
        throw new Error('fixture sem posição');
      }
      position.asset.maturityDate = '2026-05-15';

      // Act
      const { root } = await openLoaded('/inicio', summary);

      // Assert
      expect(text(cards(root)[0])).toContain('venceu em 15/05/2026');
      expect(text(cards(root)[0])).not.toContain('vence em');
    });

    it('mostra o ganho negativo do investimento com "−" e sem o sinal do formatador', async () => {
      // Arrange
      const summary = examplePortfolioSummary();
      const asset = summary.byAsset?.[0];
      if (!asset) {
        throw new Error('fixture sem byAsset');
      }
      asset.totalNetYield = -85.39;

      // Act
      const { root } = await openLoaded('/inicio', summary);

      // Assert
      expect(gains(cards(root)[0])).toEqual(['ficou para você', `−${NBSP}${money('85,39')}`]);
    });

    it('põe o sinal do ganho (U+2212 ou +) seguido de U+00A0 e do "R$", para o sinal nunca ficar sozinho na linha (DESIGN §5)', async () => {
      // Arrange
      const summary = examplePortfolioSummary();
      const asset = summary.byAsset?.[0];
      if (!asset) {
        throw new Error('fixture sem byAsset');
      }
      asset.totalNetYield = -85.39;

      // Act
      const { root } = await openLoaded('/inicio', summary);

      // Assert
      const value = cards(root)[0].querySelector('.rf-investment-card__gain-value')?.textContent ?? '';
      const sign = Array.from(value.trim(), (char) => char.codePointAt(0)).slice(0, 5);
      expect(sign).toEqual([0x2212, 0xa0, 0x52, 0x24, 0xa0]);
    });
  });

  describe('data usada e rótulos (T-130)', () => {
    it('com a data usada igual a hoje', async () => {
      // Arrange
      today = '2026-11-30';

      // Act
      const { root } = await openLoaded('/inicio');

      // Assert
      expect(headline(root)).toBe('Se você resgatar tudo hoje, recebe');
      expect(text(root.querySelector('.rf-home-breakdown__date'))).toBe('valores de hoje, 30/11/2026');
      expect(root.querySelector('rf-composition-bar svg')?.getAttribute('aria-label')).toBe(
        'Composição do valor de hoje',
      );
    });

    it('com a data usada antes de hoje', async () => {
      // Arrange
      today = '2026-11-30';
      const summary = { ...examplePortfolioSummary(), referenceDate: '2026-10-30' };

      // Act
      const { root } = await openLoaded('/inicio?data=2026-10-30', summary);

      // Assert
      expect(headline(root)).toBe('Se você tivesse resgatado tudo em 30/10/2026, teria recebido');
      expect(text(root.querySelector('.rf-home-breakdown__date'))).toBe('valores de 30/10/2026');
      expect(root.querySelector('rf-composition-bar svg')?.getAttribute('aria-label')).toBe(
        'Composição do valor em 30/10/2026',
      );
    });

    it('com a data usada depois de hoje', async () => {
      // Arrange
      today = '2026-11-30';
      const summary = { ...examplePortfolioSummary(), referenceDate: '2027-03-10' };

      // Act
      const { root } = await openLoaded('/inicio?data=2027-03-10', summary);

      // Assert
      expect(headline(root)).toBe('Em 10/03/2027, se resgatar tudo, você recebe');
      expect(text(root.querySelector('.rf-home-breakdown__date'))).toBe('valores de 10/03/2027');
    });
  });

  describe('estimado e projetado (CA-03)', () => {
    function projectedSummary(): PortfolioSummaryResponse {
      const summary = examplePortfolioSummary();
      const projection = summary.positions?.[0]?.projection;
      if (!projection) {
        throw new Error('fixture sem projeção');
      }
      projection.isProjected = true;
      return { ...summary, isProjected: true, referenceDate: '2027-03-10' };
    }

    it('T-131 com isProjected mostra "cerca de" no número e no "ficou para você", não no "Você colocou", e o aviso com a data', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio?data=2027-03-10', projectedSummary());

      // Assert
      expect(spokenAmount(root)).toBe(`cerca de ${money('1.085,39')}`);
      const support = text(root.querySelector('.rf-home-summary__support'));
      expect(support).toBe(
        `Você colocou ${money('1.000,00')} e ficou para você cerca de ${money('85,39')}, já sem o imposto.`,
      );
      expect(noticeTexts(root)).toEqual([
        'Para 10/03/2027, supomos que o CDI e a inflação mais recentes se mantêm até lá. É uma estimativa, não uma garantia.',
      ]);
    });

    it('T-132 um depósito estimado mostra o aviso com o nome do investimento', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio', examplePortfolioSummaryWithTwoAssets());

      // Assert
      expect(noticeTexts(root)).toEqual([
        'A inflação mais recente ainda não saiu. Usamos a última publicada para estimar Tesouro IPCA+ 2035.',
      ]);
    });

    it('T-132 dois investimentos estimados têm os nomes ligados por "e", na ordem da lista', async () => {
      // Arrange
      const summary = examplePortfolioSummaryWithTwoAssets();
      summary.positions?.forEach((position) => {
        if (position.projection) {
          position.projection.isEstimated = true;
        }
      });

      // Act
      const { root } = await openLoaded('/inicio', summary);

      // Assert
      expect(noticeTexts(root)).toEqual([
        'A inflação mais recente ainda não saiu. Usamos a última publicada para estimar Tesouro IPCA+ 2035 e QA-01 CDB XYZ 100% CDI.',
      ]);
    });

    it('T-132 com os dois indicadores falsos não há aviso nem "cerca de"', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio');

      // Assert
      expect(noticeTexts(root)).toEqual([]);
      expect(spokenAmount(root)).toBe(money('1.085,39'));
      expect(text(root)).not.toContain('cerca de');
    });

    it('mostra os dois avisos quando o consolidado é estimado e projetado', async () => {
      // Arrange
      const summary = { ...examplePortfolioSummaryWithTwoAssets(), isProjected: true };

      // Act
      const { root } = await openLoaded('/inicio', summary);

      // Assert
      const notices = noticeTexts(root);
      expect(notices).toHaveLength(2);
      expect(notices[0]).toContain('estimar Tesouro IPCA+ 2035.');
      expect(notices[1]).toContain('supomos que o CDI e a inflação mais recentes se mantêm até lá');
    });

    it('I5 com isProjected a legenda da barra leva "cerca de" nos valores, menos em "Você colocou"', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio?data=2027-03-10', projectedSummary());

      // Assert
      const legend = Array.from(root.querySelectorAll('rf-composition-bar dd')).map((value) => text(value));
      expect(legend[0]).not.toContain('cerca de');
      expect(legend[1]).toContain('cerca de');
      expect(legend[2]).toContain('cerca de');
    });

    it('I5 sem estimado nem projetado a legenda da barra não leva "cerca de"', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio');

      // Assert
      expect(text(root.querySelector('rf-composition-bar'))).not.toContain('cerca de');
    });

    it('I2 os avisos vêm depois da lista de investimentos, como manda o P8, e não entre o número e a barra', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio', { ...examplePortfolioSummaryWithTwoAssets(), isProjected: true });

      // Assert
      const list = root.querySelector('.rf-home__list');
      const bar = root.querySelector('rf-composition-bar');
      const notice = root.querySelector('rf-notice');
      expect(list && notice && list.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(bar && notice && bar.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('T-133 o cartão do investimento estimado tem "cerca de" e o dos outros não', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio', examplePortfolioSummaryWithTwoAssets());

      // Assert
      const [treasury, cdb] = cards(root);
      expect(text(treasury)).toContain('cerca de');
      expect(text(cdb)).not.toContain('cerca de');
    });
  });

  describe('Tesouro antes do vencimento (CA-17, T-139)', () => {
    it('põe o asterisco no cartão do Tesouro e no número dominante, e a nota uma vez depois da lista', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio', examplePortfolioSummaryWithTwoAssets());

      // Assert
      const [treasury, cdb] = cards(root);
      expect(treasury.querySelector('.rf-amount__note')?.textContent).toBe('*');
      expect(cdb.querySelector('.rf-amount__note')).toBeNull();
      expect(spokenAmount(root)).toContain('(veja a nota)');
      const notes = Array.from(root.querySelectorAll('.rf-home__treasury-note'));
      expect(notes).toHaveLength(1);
      expect(text(notes[0])).toBe(
        '* Valor pela taxa contratada. Vendendo antes do vencimento, o preço do dia pode ser maior ou menor.',
      );
      const list = root.querySelector('ul');
      expect(list?.compareDocumentPosition(notes[0])).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it('sem Tesouro antes do vencimento não há asterisco nem nota', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio');

      // Assert
      expect(root.querySelector('.rf-amount__note')).toBeNull();
      expect(root.querySelector('.rf-home__treasury-note')).toBeNull();
      expect(spokenAmount(root)).not.toContain('(veja a nota)');
    });

    it('com a data usada no vencimento ou depois dele o Tesouro não leva asterisco', async () => {
      // Arrange
      const summary = { ...examplePortfolioSummaryWithTwoAssets(), referenceDate: '2035-05-15' };

      // Act
      const { root } = await openLoaded('/inicio?data=2035-05-15', summary);

      // Assert
      expect(root.querySelector('.rf-amount__note')).toBeNull();
      expect(root.querySelector('.rf-home__treasury-note')).toBeNull();
    });
  });

  describe('primeira visita e vazio com data (CA-02, T-128, T-129)', () => {
    it('T-128 sem ?data= e sem depósitos mostra o convite, o <h1> dele, nenhum valor e nenhum seletor', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio', emptySummary());

      // Assert
      expect(text(root.querySelector('h1'))).toBe('Comece pelo seu primeiro investimento');
      expect(linkNamed(root, 'Cadastrar investimento')?.getAttribute('href')).toBe('/investimentos/novo');
      expect(root.textContent).not.toContain('R$');
      expect(root.querySelector('input[type="date"]')).toBeNull();
      expect(root.querySelector('rf-composition-bar')).toBeNull();
      expect(root.querySelector('rf-amount')).toBeNull();
      expect(root.querySelector('.rf-home__mark')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('T-129 com ?data= e sem depósitos mostra a frase com a data e o seletor, sem convite', async () => {
      // Arrange e Act
      const { root } = await openLoaded('/inicio?data=2026-10-30', emptySummary('2026-10-30'));

      // Assert
      expect(text(root.querySelector('h1'))).toBe('Início');
      expect(text(root)).toContain('Nenhum investimento seu tinha depósito até 30/10/2026.');
      expect(dateInput(root).value).toBe('2026-10-30');
      expect(buttonNamed(root, 'Ver os valores mais recentes')).toBeDefined();
      expect(root.querySelector('rf-composition-bar')).toBeNull();
      expect(root.textContent).not.toContain('R$');
    });
  });

  describe('do vazio com data para os valores mais recentes (B1, WCAG 2.4.3)', () => {
    it('não mostra o convite de primeira visita enquanto os valores mais recentes carregam e mantém o campo e o foco', async () => {
      // Arrange
      const { harness, root } = await openLoaded('/inicio?data=2018-01-02', emptySummary('2018-01-02'));
      const input = dateInput(root);
      input.focus();
      const welcomeSeen: boolean[] = [];
      const observer = new MutationObserver(() => {
        welcomeSeen.push(root.querySelector('.rf-home__mark') !== null);
      });
      observer.observe(root, { childList: true, subtree: true });

      // Act
      buttonNamed(root, 'Ver os valores mais recentes')?.click();
      await harness.fixture.whenStable();

      // Assert: com a URL já sem data e a resposta ainda a caminho
      expect(router.url).toBe('/inicio');
      expect(root.querySelector('.rf-home__mark')).toBeNull();
      expect(text(root.querySelector('h1'))).toBe('Início');
      expect(dateInput(root)).toBe(input);
      expect(document.activeElement).toBe(input);

      // Act e Assert: a resposta chega
      await respond(harness, examplePortfolioSummary());
      await Promise.resolve();
      observer.disconnect();
      expect(welcomeSeen).not.toContain(true);
      expect(dateInput(root)).toBe(input);
      expect(document.activeElement).toBe(input);
      expect(root.querySelector('rf-amount')).not.toBeNull();
    });

    it('se a carteira está vazia também nos valores mais recentes, o convite aparece só depois da resposta e o foco vai ao <h1>', async () => {
      // Arrange
      const { harness, root } = await openLoaded('/inicio?data=2018-01-02', emptySummary('2018-01-02'));
      dateInput(root).focus();

      // Act
      buttonNamed(root, 'Ver os valores mais recentes')?.click();
      await harness.fixture.whenStable();
      expect(root.querySelector('.rf-home__mark')).toBeNull();
      await respond(harness, emptySummary());

      // Assert
      expect(text(root.querySelector('h1'))).toBe('Comece pelo seu primeiro investimento');
      expect(root.querySelector('input[type="date"]')).toBeNull();
      expect(document.activeElement).toBe(root.querySelector('h1'));
    });
  });

  describe('<h1> e carregamento', () => {
    it('mostra o <h1> "Início" e o seletor já no carregamento, com o esqueleto e aria-busy, e sem nenhum valor', async () => {
      // Arrange e Act
      const { root } = await open('/inicio');

      // Assert
      expect(text(root.querySelector('h1'))).toBe('Início');
      expect(dateInput(root)).toBeDefined();
      expect(root.querySelector('[aria-busy="true"] rf-skeleton')).not.toBeNull();
      expect(root.textContent).not.toContain('R$');
      summaryRequest().flush(successEnvelope(examplePortfolioSummary()));
    });

    it('é o mesmo <h1> do carregamento até os dados, e o esqueleto some', async () => {
      // Arrange
      const { harness, root } = await open('/inicio');
      const before = root.querySelector('h1');

      // Act
      await respond(harness, examplePortfolioSummary());

      // Assert
      expect(root.querySelector('h1')).toBe(before);
      expect(root.querySelector('rf-skeleton')).toBeNull();
      expect(root.querySelector('[aria-busy="true"]')).toBeNull();
    });

    it('é o mesmo <h1> quando a primeira visita troca o texto dele', async () => {
      // Arrange
      const { harness, root } = await open('/inicio');
      const before = root.querySelector('h1');

      // Act
      await respond(harness, emptySummary());

      // Assert
      expect(root.querySelector('h1')).toBe(before);
      expect(text(before)).toBe('Comece pelo seu primeiro investimento');
    });
  });

  describe('troca de data (CA-04, T-134, T-135)', () => {
    it('T-134 aplicar outra data navega para ?data=, pede o consolidado com ela e mantém o foco no mesmo campo', async () => {
      // Arrange
      const { harness, root } = await openLoaded('/inicio');
      const input = dateInput(root);
      input.focus();

      // Act
      submitDate(input, '2026-10-30');
      await harness.fixture.whenStable();

      // Assert
      expect(router.url).toBe('/inicio?data=2026-10-30');
      const request = summaryRequest();
      expect(request.request.params.get('referenceDate')).toBe('2026-10-30');
      expect(dateInput(root)).toBe(input);
      expect(document.activeElement).toBe(input);
      await respond(harness, { ...examplePortfolioSummary(), referenceDate: '2026-10-30' }, request);
      expect(dateInput(root)).toBe(input);
      expect(document.activeElement).toBe(input);
    });

    it('mantém os valores anteriores com aria-busy até a resposta da nova data chegar, sem esqueleto', async () => {
      // Arrange
      const { harness, root } = await openLoaded('/inicio');

      // Act
      submitDate(dateInput(root), '2026-10-30');
      await harness.fixture.whenStable();

      // Assert
      expect(root.querySelector('[aria-busy="true"]')).not.toBeNull();
      expect(root.querySelector('rf-skeleton')).toBeNull();
      expect(spokenAmount(root)).toBe(money('1.085,39'));
      summaryRequest().flush(successEnvelope({ ...examplePortfolioSummary(), referenceDate: '2026-10-30' }));
    });

    it('T-135 depois da troca o LiveAnnouncer recebe "Valores de dd/mm/aaaa"', async () => {
      // Arrange
      const { harness, root } = await openLoaded('/inicio');
      const announce = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
      expect(announce).not.toHaveBeenCalled();

      // Act
      submitDate(dateInput(root), '2026-10-30');
      await harness.fixture.whenStable();
      await respond(harness, { ...examplePortfolioSummary(), referenceDate: '2026-10-30' });

      // Assert
      expect(announce).toHaveBeenCalledTimes(1);
      expect(announce).toHaveBeenCalledWith('Valores de 30/10/2026', 'polite');
    });

    it('anuncia também o texto do aviso de projetado depois da data', async () => {
      // Arrange
      const { harness, root } = await openLoaded('/inicio');
      const announce = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
      const projected = { ...examplePortfolioSummary(), referenceDate: '2027-03-10', isProjected: true };

      // Act
      submitDate(dateInput(root), '2027-03-10');
      await harness.fixture.whenStable();
      await respond(harness, projected);

      // Assert
      expect(announce).toHaveBeenCalledWith(
        'Valores de 10/03/2027. Para 10/03/2027, supomos que o CDI e a inflação mais recentes se mantêm até lá. É uma estimativa, não uma garantia.',
        'polite',
      );
    });

    it('não anuncia nada no primeiro carregamento da página', async () => {
      // Arrange
      const announce = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');

      // Act
      await openLoaded('/inicio');

      // Assert
      expect(announce).not.toHaveBeenCalled();
    });

    it('T-135 "Ver os valores mais recentes" tira o ?data= e leva o foco ao campo de data', async () => {
      // Arrange
      const { harness, root } = await openLoaded('/inicio?data=2026-10-30', {
        ...examplePortfolioSummary(),
        referenceDate: '2026-10-30',
      });
      const input = dateInput(root);

      // Act
      buttonNamed(root, 'Ver os valores mais recentes')?.click();
      await harness.fixture.whenStable();

      // Assert
      expect(router.url).toBe('/inicio');
      const request = summaryRequest();
      expect(request.request.params.has('referenceDate')).toBe(false);
      expect(document.activeElement).toBe(input);
      await respond(harness, examplePortfolioSummary(), request);
      expect(dateInput(root)).toBe(input);
      expect(document.activeElement).toBe(input);
      expect(buttonNamed(root, 'Ver os valores mais recentes')).toBeUndefined();
    });
  });

  describe('erro (CA-05, T-136, T-137)', () => {
    const MESSAGE =
      'Não foi possível calcular o investimento "Reserva". Não temos a cotação do CDI de 30/10/2026. Escolha uma data até esse dia.';

    function failWith400(request: TestRequest): void {
      request.flush(errorEnvelope(400, MESSAGE), { status: 400, statusText: 'Bad Request' });
    }

    it('T-136 400 da API mostra a mensagem dela e "Tentar de novo", com o seletor visível e o foco ainda no campo', async () => {
      // Arrange
      const { harness, root } = await openLoaded('/inicio');
      const input = dateInput(root);
      input.focus();

      // Act
      submitDate(input, '2026-11-02');
      await harness.fixture.whenStable();
      failWith400(summaryRequest());
      await harness.fixture.whenStable();

      // Assert
      const alert = root.querySelector('[role="alert"]');
      expect(text(alert)).toBe(MESSAGE);
      expect(buttonNamed(root, 'Tentar de novo')).toBeDefined();
      expect(dateInput(root)).toBe(input);
      expect(document.activeElement).toBe(input);
      expect(root.querySelector('rf-amount')).toBeNull();
      expect(text(root.querySelector('h1'))).toBe('Início');
    });

    it('I4 (UI-05) 400 de leitura oferece "Escolher outra data", que leva o foco ao campo de data', async () => {
      // Arrange
      const { harness, root } = await open('/inicio?data=2026-11-02');
      failWith400(summaryRequest());
      await harness.fixture.whenStable();
      const input = dateInput(root);

      // Act
      buttonNamed(root, 'Escolher outra data')?.click();
      await harness.fixture.whenStable();

      // Assert
      expect(buttonNamed(root, 'Tentar de novo')).toBeDefined();
      expect(document.activeElement).toBe(input);
      expect(dateInput(root)).toBe(input);
    });

    it('I4 (UI-05) erro que não é 400 não sugere outra data', async () => {
      // Arrange
      const { harness, root } = await open('/inicio');

      // Act
      summaryRequest().error(new ProgressEvent('error'));
      await harness.fixture.whenStable();

      // Assert
      expect(buttonNamed(root, 'Tentar de novo')).toBeDefined();
      expect(buttonNamed(root, 'Escolher outra data')).toBeUndefined();
    });

    it('mostra o erro de conexão no primeiro carregamento, com o seletor visível', async () => {
      // Arrange
      const { harness, root } = await open('/inicio');

      // Act
      summaryRequest().error(new ProgressEvent('error'));
      await harness.fixture.whenStable();

      // Assert
      expect(text(root.querySelector('[role="alert"]'))).toBe(
        'Não conseguimos carregar seus investimentos. Seus dados continuam salvos.',
      );
      expect(buttonNamed(root, 'Tentar de novo')).toBeDefined();
      expect(dateInput(root)).toBeDefined();
    });

    it('T-137 "Tentar de novo" chama o consolidado de novo com a mesma data e leva o foco ao <h1>', async () => {
      // Arrange
      const { harness, root } = await open('/inicio?data=2026-11-02');
      failWith400(summaryRequest());
      await harness.fixture.whenStable();

      // Act
      buttonNamed(root, 'Tentar de novo')?.click();
      await harness.fixture.whenStable();

      // Assert
      const request = summaryRequest();
      expect(request.request.params.get('referenceDate')).toBe('2026-11-02');
      expect(document.activeElement).toBe(root.querySelector('h1'));
      expect(root.querySelector('h1')?.getAttribute('tabindex')).toBe('-1');
      request.flush(successEnvelope({ ...examplePortfolioSummary(), referenceDate: '2026-11-02' }));
    });

    it('T-137 se o erro voltar depois de "Tentar de novo", o aviso novo aparece com role="alert"', async () => {
      // Arrange
      const { harness, root } = await open('/inicio');
      failWith400(summaryRequest());
      await harness.fixture.whenStable();
      buttonNamed(root, 'Tentar de novo')?.click();
      await harness.fixture.whenStable();

      // Act
      failWith400(summaryRequest());
      await harness.fixture.whenStable();

      // Assert
      expect(text(root.querySelector('[role="alert"]'))).toBe(MESSAGE);
      expect(buttonNamed(root, 'Tentar de novo')).toBeDefined();
    });

    it('anuncia "Valores de dd/mm/aaaa" quando "Tentar de novo" dá certo', async () => {
      // Arrange
      const { harness, root } = await open('/inicio');
      failWith400(summaryRequest());
      await harness.fixture.whenStable();
      const announce = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
      buttonNamed(root, 'Tentar de novo')?.click();
      await harness.fixture.whenStable();

      // Act
      await respond(harness, examplePortfolioSummary());

      // Assert
      expect(announce).toHaveBeenCalledWith('Valores de 30/11/2026', 'polite');
    });
  });

  describe('?data= na URL', () => {
    it('retira ?data=30-10-2026 da URL com replaceUrl e pede o consolidado sem data', async () => {
      // Arrange
      const navigate = vi.spyOn(router, 'navigate');
      const harness = await RouterTestingHarness.create();

      // Act
      await harness.navigateByUrl('/inicio?data=30-10-2026');
      await harness.fixture.whenStable();

      // Assert
      const request = summaryRequest();
      expect(request.request.params.has('referenceDate')).toBe(false);
      request.flush(successEnvelope(examplePortfolioSummary()));
      expect(router.url).toBe('/inicio');
      expect(navigate).toHaveBeenCalledWith(
        [],
        expect.objectContaining({ queryParams: { data: null }, replaceUrl: true }),
      );
    });

    it('retira ?data=2026-02-30 (formato certo, dia que não existe) da URL com replaceUrl e pede o consolidado sem data', async () => {
      // Arrange
      const navigate = vi.spyOn(router, 'navigate');
      const harness = await RouterTestingHarness.create();

      // Act
      await harness.navigateByUrl('/inicio?data=2026-02-30');
      await harness.fixture.whenStable();

      // Assert
      const request = summaryRequest();
      expect(request.request.params.has('referenceDate')).toBe(false);
      request.flush(successEnvelope(examplePortfolioSummary()));
      expect(router.url).toBe('/inicio');
      expect(navigate).toHaveBeenCalledWith(
        [],
        expect.objectContaining({ queryParams: { data: null }, replaceUrl: true }),
      );
    });

    it('pede o consolidado com a data da URL e mantém a URL quando ?data= é válido', async () => {
      // Arrange
      const harness = await RouterTestingHarness.create();

      // Act
      await harness.navigateByUrl('/inicio?data=2026-10-30');
      await harness.fixture.whenStable();

      // Assert
      const request = summaryRequest();
      expect(request.request.params.get('referenceDate')).toBe('2026-10-30');
      request.flush(successEnvelope({ ...examplePortfolioSummary(), referenceDate: '2026-10-30' }));
      expect(router.url).toBe('/inicio?data=2026-10-30');
    });

    it('pede o consolidado sem data quando a URL não traz ?data=', async () => {
      // Arrange
      const harness = await RouterTestingHarness.create();

      // Act
      await harness.navigateByUrl('/inicio');
      await harness.fixture.whenStable();

      // Assert
      const request = summaryRequest();
      expect(request.request.params.has('referenceDate')).toBe(false);
      request.flush(successEnvelope(examplePortfolioSummary()));
      expect(router.url).toBe('/inicio');
    });
  });
});
