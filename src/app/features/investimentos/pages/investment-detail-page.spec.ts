import { LiveAnnouncer } from '@angular/cdk/a11y';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { MockInstance } from 'vitest';
import type { components } from '../../../api/schema';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { errorEnvelope, exampleAsset, successEnvelope } from '../../../core/http/testing/envelopes';
import { readInvestmentAsset } from '../../../core/assets/asset.models';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { TODAY } from '../../../core/time/today-in-sao-paulo';
import {
  exampleAssetProjectionWithTwoDeposits,
  exampleChartProjection,
  exampleMaturityProjection,
} from '../data/testing/projection-fixtures';
import { InvestmentDetailPage } from './investment-detail-page';

type AssetResponse = components['schemas']['AssetResponse'];
type AssetProjectionResponse = components['schemas']['AssetProjectionResponse'];
type PositionProjectionResponse = components['schemas']['PositionProjectionResponse'];

@Component({ selector: 'rf-fake-page', template: '<h1>Outra página</h1>' })
class FakePage {}

const ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';
const ASSET_URL = `/api/Assets/${ASSET_ID}`;
const PROJECTION_URL = `${ASSET_URL}/projection`;
/** Os vencimentos dos investimentos de exemplo desta página (o CDB e o Tesouro IPCA+ de `treasuryAsset`). */
const MATURITY_DATES = ['2027-06-01', '2035-05-15'];
const NBSP = String.fromCodePoint(0xa0);
const MATURITY_NOTICE =
  'Supomos que o CDI e a inflação mais recentes se mantêm até o vencimento. É uma estimativa, não uma garantia.';
const TREASURY_NOTE =
  '* Valor pela taxa contratada. Vendendo antes do vencimento, o preço do dia pode ser maior ou menor.';

/** Valor de moeda como o formatador o escreve (com U+00A0 entre "R$" e o número). */
function money(value: string): string {
  return `R$${NBSP}${value}`;
}

function treasuryAsset(): AssetResponse {
  return {
    ...exampleAsset(),
    name: 'Tesouro IPCA+ 2035',
    assetType: 'TreasuryBond',
    indexType: 'Ipca',
    rate: 6,
    maturityDate: '2035-05-15',
  };
}

/** A projeção de hoje com os depósitos trocados (campos soltos), sem mexer nos totais. */
function todayWith(
  mapPosition: (position: PositionProjectionResponse, index: number) => PositionProjectionResponse,
): AssetProjectionResponse {
  const base = exampleAssetProjectionWithTwoDeposits();
  return { ...base, positions: (base.positions ?? []).map(mapPosition) };
}

function emptyProjection(referenceDate = '2026-11-30'): AssetProjectionResponse {
  return {
    assetId: ASSET_ID,
    totalInvestedAmount: 0,
    totalGrossAmount: 0,
    totalGrossYield: 0,
    totalTaxAmount: 0,
    totalIofAmount: 0,
    totalNetAmount: 0,
    positionCount: 0,
    referenceDate,
    positions: [],
    totalNetYield: 0,
  };
}

describe('InvestmentDetailPage', () => {
  let httpMock: HttpTestingController;
  let router: Router;
  let today: string;

  beforeEach(() => {
    today = '2026-11-30';
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'inicio', component: FakePage },
            { path: 'investimentos/:id', component: InvestmentDetailPage },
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
    // Com a projeção do vencimento carregada o gráfico pede uma leitura por data (P7). Os testes antigos, que não olham o
    // gráfico, não as respondem: `match` as tira da fila. Só elas: a projeção do vencimento e a da data `?data=` da URL
    // seguem na fila e reprovam o `verify` se o teste esquecer de respondê-las. Os testes do gráfico (abaixo) conferem
    // cada leitura.
    httpMock.match(isChartPointRequest);
    httpMock.verify();
  });

  /** Uma leitura do gráfico: a projeção numa data que não é a do vencimento nem a da URL (`?data=`). */
  function isChartPointRequest(req: { url: string; params: { get(name: string): string | null } }): boolean {
    const date = req.params.get('referenceDate');
    const urlDate = router.parseUrl(router.url).queryParams['data'] as string | undefined;
    return req.url === PROJECTION_URL && date !== null && !MATURITY_DATES.includes(date) && date !== urlDate;
  }

  /** Normaliza só espaço de quebra de linha: o U+00A0 do formatador fica como está. */
  function text(element: Element | null): string {
    return (element?.textContent ?? '').replace(/[ \t\r\n]+/g, ' ').trim();
  }

  function assetRequest(): TestRequest {
    return httpMock.expectOne((req) => req.url === ASSET_URL);
  }

  function projectionRequest(referenceDate: string | null): TestRequest {
    return httpMock.expectOne(
      (req) => req.url === PROJECTION_URL && (req.params.get('referenceDate') ?? null) === referenceDate,
    );
  }

  /** Os pedidos da projeção do vencimento (o `referenceDate` é o `maturityDate` do investimento). */
  function maturityRequests(maturityDate = '2027-06-01'): TestRequest[] {
    return httpMock.match((req) => req.url === PROJECTION_URL && req.params.get('referenceDate') === maturityDate);
  }

  /**
   * Deixa a tela reagir: roda a detecção de mudanças e espera as respostas entregues virarem estado. Não usa
   * `whenStable()`, que espera os pedidos pendentes do `httpResource` e nunca termina com a resposta ainda por vir.
   */
  async function settle(harness: RouterTestingHarness): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
      harness.fixture.detectChanges();
      await new Promise((resolve) => {
        setTimeout(resolve);
      });
    }
  }

  async function open(url: string): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await settle(harness);
    return { harness, root: harness.routeNativeElement as HTMLElement };
  }

  interface Responses {
    asset?: AssetResponse;
    today?: AssetProjectionResponse;
    maturity?: AssetProjectionResponse;
    /** A data pedida da projeção de hoje (a da URL); `null` é a data padrão. */
    todayDate?: string | null;
  }

  /** Abre a página e responde o investimento, a projeção de hoje e a do vencimento. */
  async function openLoaded(
    url: string,
    responses: Responses = {},
  ): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const opened = await open(url);
    const asset = responses.asset ?? exampleAsset();
    assetRequest().flush(successEnvelope(asset));
    projectionRequest(responses.todayDate ?? null).flush(
      successEnvelope(responses.today ?? exampleAssetProjectionWithTwoDeposits()),
    );
    await settle(opened.harness);
    projectionRequest(asset.maturityDate ?? '').flush(
      successEnvelope(responses.maturity ?? exampleMaturityProjection()),
    );
    await settle(opened.harness);
    return opened;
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

  function buttonNamed(root: HTMLElement, name: string): HTMLElement | undefined {
    return Array.from(root.querySelectorAll<HTMLElement>('button, a')).find((element) => text(element) === name);
  }

  function heroAmount(root: HTMLElement): HTMLElement {
    const amount = root.querySelector<HTMLElement>('rf-detail-today rf-amount');
    if (!amount) {
      throw new Error('O número dominante não existe.');
    }
    return amount;
  }

  function spoken(amount: Element | null | undefined): string {
    return text(amount?.querySelector('.cdk-visually-hidden') ?? null);
  }

  function maturityCard(root: HTMLElement): HTMLElement | null {
    return root.querySelector<HTMLElement>('rf-detail-maturity');
  }

  function rows(root: HTMLElement): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>('rf-table tbody tr'));
  }

  function cell(row: HTMLElement, label: string): HTMLElement {
    const found = row.querySelector<HTMLElement>(`td[data-label="${label}"]`);
    if (!found) {
      throw new Error(`A célula "${label}" não existe.`);
    }
    return found;
  }

  function notices(root: HTMLElement): string[] {
    return Array.from(root.querySelectorAll('rf-notice')).map((notice) => text(notice));
  }

  function h2Texts(root: HTMLElement): string[] {
    return Array.from(root.querySelectorAll('h2')).map((heading) => text(heading));
  }

  /** Todo "R$ …" que aparece na tela, para conferir que nenhum valor foi inventado (UI-01). */
  function moneyOnScreen(root: HTMLElement): string[] {
    const regex = new RegExp(`R\\$${NBSP}[\\d.]+,\\d{2}`, 'g');
    return Array.from(new Set(text(root).match(regex) ?? []));
  }

  /** Todo número das fixtures de resposta, escrito como o formatador escreve (só formatação, sem conta). */
  function fixtureMoney(...projections: AssetProjectionResponse[]): Set<string> {
    const format = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    const found = new Set<string>();
    const walk = (value: unknown): void => {
      if (typeof value === 'number') {
        found.add(format.format(value));
      } else if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (typeof value === 'object' && value !== null) {
        Object.values(value).forEach(walk);
      }
    };
    projections.forEach(walk);
    return found;
  }

  describe('com dados (CA-14, T-140)', () => {
    it('T-140 mostra o totalNetAmount da data usada e o do vencimento, e todo "R$" da tela vem das fixtures', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(spoken(heroAmount(root))).toBe(money('1.587,71'));
      expect(spoken(maturityCard(root)?.querySelector('rf-amount'))).toBe(`cerca de ${money('1.673,40')}`);
      const allowed = fixtureMoney(exampleAssetProjectionWithTwoDeposits(), exampleMaturityProjection());
      expect(moneyOnScreen(root).length).toBeGreaterThan(8);
      for (const value of moneyOnScreen(root)) {
        expect(allowed.has(value), `${value} não está nas fixtures`).toBe(true);
      }
    });

    it('usa o rótulo "hoje" e a linha "valores de hoje" quando a data usada é hoje', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(text(heroAmount(root).querySelector('.rf-amount__label'))).toBe('Se você resgatar hoje, recebe');
      expect(text(root)).toContain('valores de hoje, 30/11/2026');
      expect(root.querySelector('rf-composition-bar svg')?.getAttribute('aria-label')).toBe(
        'Composição do valor de hoje',
      );
      expect(text(root.querySelector('rf-table th:last-child'))).toBe('Recebe hoje');
    });

    it('com uma data passada usa os rótulos "tivesse resgatado" e "Recebia em"', async () => {
      // Arrange
      const projection = { ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2026-10-30' };

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2026-10-30`, {
        today: projection,
        todayDate: '2026-10-30',
      });

      // Assert
      expect(text(heroAmount(root).querySelector('.rf-amount__label'))).toBe(
        'Se você tivesse resgatado em 30/10/2026, teria recebido',
      );
      expect(text(root)).toContain('valores de 30/10/2026');
      expect(text(root.querySelector('rf-table th:last-child'))).toBe('Recebia em 30/10/2026');
    });

    it('com uma data futura usa os rótulos "Em dd/mm/aaaa, se resgatar, você recebe" e "Recebe em"', async () => {
      // Arrange
      const projection = { ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2026-12-15' };

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2026-12-15`, {
        today: projection,
        todayDate: '2026-12-15',
      });

      // Assert
      expect(text(heroAmount(root).querySelector('.rf-amount__label'))).toBe('Em 15/12/2026, se resgatar, você recebe');
      expect(text(root.querySelector('rf-table th:last-child'))).toBe('Recebe em 15/12/2026');
    });

    it('mostra a composição com os totais da projeção de hoje', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      const legend = text(root.querySelector('rf-detail-today rf-composition-bar dl'));
      expect(legend).toContain(money('1.500,00'));
      expect(legend).toContain(money('87,71'));
      expect(legend).toContain(money('19,51'));
      expect(legend).toContain(money('2,48'));
    });

    it('descreve o investimento e o vencimento, com "2 depósitos"', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(text(root.querySelector('.rf-detail__meta'))).toBe(
        'CDB · 100% do CDI · vence em 01/06/2027 · 2 depósitos',
      );
    });

    it('T-157 diz "1 depósito" no singular', async () => {
      // Arrange
      const [, oldest] = exampleAssetProjectionWithTwoDeposits().positions ?? [];
      const single = { ...exampleAssetProjectionWithTwoDeposits(), positionCount: 1, positions: [oldest] };

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: single });

      // Assert
      expect(text(root.querySelector('.rf-detail__meta'))).toBe('CDB · 100% do CDI · vence em 01/06/2027 · 1 depósito');
    });

    it('T-234 oferece "Editar" e "Registrar depósito" com o ?investimento=<id>', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(buttonNamed(root, 'Editar')?.getAttribute('href')).toBe(`/investimentos/${ASSET_ID}/editar`);
      expect(buttonNamed(root, 'Registrar depósito')?.getAttribute('href')).toBe(
        `/depositos/novo?investimento=${ASSET_ID}`,
      );
    });

    it('T-155 "← Início" leva o ?data= atual', async () => {
      // Arrange
      const projection = { ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2026-10-30' };

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2026-10-30`, {
        today: projection,
        todayDate: '2026-10-30',
      });

      // Assert
      expect(buttonNamed(root, '← Início')?.getAttribute('href')).toBe('/inicio?data=2026-10-30');
    });

    it('T-155 "← Início" sem ?data= leva só a /inicio', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(buttonNamed(root, '← Início')?.getAttribute('href')).toBe('/inicio');
    });
  });

  describe('vencimento (CA-14, T-141 a T-143 e T-333)', () => {
    it('T-141 pede a projeção do vencimento com referenceDate igual ao maturityDate assim que o investimento chega, sem esperar a de hoje', async () => {
      // Arrange
      const { harness } = await open(`/investimentos/${ASSET_ID}`);
      const todayRequest = projectionRequest(null);
      expect(maturityRequests()).toHaveLength(0);

      // Act
      assetRequest().flush(successEnvelope(exampleAsset()));
      await settle(harness);

      // Assert: a projeção de hoje segue sem resposta
      const [maturity] = maturityRequests();
      expect(maturity.request.params.get('referenceDate')).toBe('2027-06-01');
      todayRequest.flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      maturity.flush(successEnvelope(exampleMaturityProjection()));
    });

    it('mostra "No vencimento" com o rótulo, o valor e "em dd/mm/aaaa"', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      const card = maturityCard(root);
      expect(text(card?.querySelector('h2') ?? null)).toBe('No vencimento');
      expect(text(card?.querySelector('rf-amount .rf-amount__label') ?? null)).toBe(
        'Se você esperar até o vencimento, recebe',
      );
      expect(text(card)).toContain('em 01/06/2027');
    });

    it('T-142 com isProjected no vencimento mostra "cerca de" e o aviso do vencimento', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      const card = maturityCard(root);
      expect(text(card?.querySelector('rf-amount .rf-amount__visual') ?? null)).toContain('cerca de');
      expect(spoken(card?.querySelector('rf-amount'))).toBe(`cerca de ${money('1.673,40')}`);
      expect(text(card)).toContain(MATURITY_NOTICE);
    });

    it('T-142 num vencimento sem projeção nem estimativa (prefixado), não mostra "cerca de" nem o aviso', async () => {
      // Arrange
      const exact = {
        ...exampleMaturityProjection(),
        positions: (exampleMaturityProjection().positions ?? []).map((position) => ({
          ...position,
          isProjected: false,
          isEstimated: false,
        })),
      };

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { maturity: exact });

      // Assert
      const card = maturityCard(root);
      expect(text(card?.querySelector('rf-amount .rf-amount__visual') ?? null)).not.toContain('cerca de');
      expect(spoken(card?.querySelector('rf-amount'))).toBe(money('1.673,40'));
      expect(text(card)).not.toContain(MATURITY_NOTICE);
    });

    it('T-143 data usada depois do vencimento: sem cartão do vencimento e com "Venceu em"', async () => {
      // Arrange
      const projection = { ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2027-08-10' };

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2027-08-10`, {
        today: projection,
        todayDate: '2027-08-10',
      });

      // Assert
      expect(maturityCard(root)).toBeNull();
      expect(root.textContent).not.toContain('No vencimento');
      expect(text(root)).toContain('Venceu em 01/06/2027. Os valores acima são os do vencimento.');
      expect(text(root.querySelector('.rf-detail__meta'))).toContain('venceu em 01/06/2027');
    });

    it('T-143 data usada igual ao vencimento: sem cartão e com "Venceu em"', async () => {
      // Arrange
      const projection = { ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2027-06-01' };

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2027-06-01`, {
        today: projection,
        todayDate: '2027-06-01',
      });

      // Assert
      expect(maturityCard(root)).toBeNull();
      expect(text(root)).toContain('Venceu em 01/06/2027. Os valores acima são os do vencimento.');
    });

    it('I6 investimento vencido não mostra a régua do Imposto de Renda, que diria "ainda vai chegar"', async () => {
      // Arrange: depósitos com alíquota maior que zero, e a data usada depois do vencimento
      const projection = { ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2027-08-10' };

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2027-08-10`, {
        today: projection,
        todayDate: '2027-08-10',
      });

      // Assert
      expect(root.querySelector('rf-detail-deposits')).not.toBeNull();
      expect(root.querySelector('rf-detail-ruler')).toBeNull();
      expect(root.querySelector('rf-tax-ruler')).toBeNull();
    });

    it('antes do vencimento não escreve "Venceu em"', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(text(root)).not.toContain('Venceu em');
    });

    const OUT_OF_RANGE = 'Este investimento vence depois do período que conseguimos calcular.';
    const FAILED = 'Não conseguimos calcular o valor no vencimento.';
    /** Uma mensagem que não diz qual é o caso: o cartão só pode decidir por `status` e `fields`. */
    const API_MESSAGE = 'Mensagem de exemplo da API.';

    /** O investimento e a projeção de hoje chegam; a do vencimento fica pendente. */
    async function openAwaitingMaturity(): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
      const opened = await open(`/investimentos/${ASSET_ID}`);
      assetRequest().flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle(opened.harness);
      return opened;
    }

    function failWith(request: TestRequest, status: number, fields: readonly string[] = []): void {
      request.flush(errorEnvelope(status, API_MESSAGE, fields), { status, statusText: 'Erro' });
    }

    function cardButtons(root: HTMLElement): string[] {
      return Array.from(maturityCard(root)?.querySelectorAll('button') ?? []).map((button) => text(button));
    }

    it('T-333 400 com referenceDate em fields: o cartão diz que vence depois do período, sem alerta nem botão', async () => {
      // Arrange
      const { harness, root } = await openAwaitingMaturity();

      // Act
      const [maturity] = maturityRequests();
      failWith(maturity, 400, ['referenceDate']);
      await settle(harness);

      // Assert: aviso de informação com o texto exato, e o resto da tela continua
      const card = maturityCard(root);
      const notice = card?.querySelector('rf-notice') ?? null;
      expect(text(notice)).toBe(OUT_OF_RANGE);
      expect(notice?.classList).toContain('rf-notice--info');
      expect(card?.querySelector('[role="alert"]')).toBeNull();
      expect(cardButtons(root)).toEqual([]);
      expect(card?.querySelector('rf-amount')).toBeNull();
      expect(text(card)).not.toContain(API_MESSAGE);
      expect(root.querySelector('rf-detail-projection-chart')).toBeNull();
      expect(spoken(heroAmount(root))).toBe(money('1.587,71'));
      expect(rows(root)).toHaveLength(2);
    });

    it.each([
      { caso: '400 sem campo', status: 400, fields: [] },
      { caso: '400 com outro campo', status: 400, fields: ['id'] },
      { caso: '404, mesmo com referenceDate em fields', status: 404, fields: ['referenceDate'] },
      { caso: '500', status: 500, fields: [] },
    ])('T-333 $caso: o cartão diz que não conseguiu calcular, com "Tentar de novo"', async ({ status, fields }) => {
      // Arrange
      const { harness, root } = await openAwaitingMaturity();

      // Act
      const [maturity] = maturityRequests();
      failWith(maturity, status, fields);
      await settle(harness);

      // Assert
      const card = maturityCard(root);
      expect(text(card?.querySelector('[role="alert"]') ?? null)).toBe(FAILED);
      expect(cardButtons(root)).toEqual(['Tentar de novo']);
      expect(card?.querySelector('rf-amount')).toBeNull();
      expect(text(card)).not.toContain(API_MESSAGE);
      expect(root.querySelector('rf-detail-projection-chart')).toBeNull();
      expect(spoken(heroAmount(root))).toBe(money('1.587,71'));
    });

    it('T-333 sem conexão (R-04): o cartão diz que não conseguiu calcular, com "Tentar de novo"', async () => {
      // Arrange
      const { harness, root } = await openAwaitingMaturity();

      // Act
      const [maturity] = maturityRequests();
      maturity.error(new ProgressEvent('error'));
      await settle(harness);

      // Assert: texto próprio do cartão, não o da lista de investimentos; o resto da tela continua
      const card = maturityCard(root);
      expect(text(card?.querySelector('[role="alert"]') ?? null)).toBe(FAILED);
      expect(cardButtons(root)).toEqual(['Tentar de novo']);
      expect(text(card)).not.toContain('seus investimentos');
      expect(spoken(heroAmount(root))).toBe(money('1.587,71'));
    });

    it('T-333 "Tentar de novo" repete só o vencimento e leva o foco ao título do cartão', async () => {
      // Arrange
      const { harness, root } = await openAwaitingMaturity();
      const [maturity] = maturityRequests();
      failWith(maturity, 500);
      await settle(harness);

      const firstAlert = maturityCard(root)?.querySelector('[role="alert"]');

      // Act
      maturityCard(root)?.querySelector<HTMLButtonElement>('button')?.click();
      await settle(harness);

      // Assert: só a projeção do vencimento é pedida de novo
      expect(document.activeElement).toBe(maturityCard(root)?.querySelector('h2'));
      httpMock.expectNone(ASSET_URL);
      expect(httpMock.match((req) => req.url === PROJECTION_URL && !req.params.has('referenceDate'))).toHaveLength(0);
      const again = maturityRequests();
      expect(again).toHaveLength(1);

      // Assert: com a resposta presa, o cartão está carregando, sem o alerta anterior nem o botão
      expect(text(maturityCard(root))).toContain('Carregando o valor no vencimento');
      expect(maturityCard(root)?.querySelector('rf-skeleton')).not.toBeNull();
      expect(maturityCard(root)?.querySelector('[role="alert"]')).toBeNull();
      expect(cardButtons(root)).toEqual([]);

      // Act: a segunda tentativa também falha
      failWith(again[0], 500);
      await settle(harness);

      // Assert: o alerta nasce de novo, para o leitor de tela anunciar, e o foco continua no título do cartão
      const secondAlert = maturityCard(root)?.querySelector('[role="alert"]') ?? null;
      expect(text(secondAlert)).toBe(FAILED);
      expect(secondAlert).not.toBe(firstAlert);
      expect(document.activeElement).toBe(maturityCard(root)?.querySelector('h2'));

      // Act: a terceira responde
      maturityCard(root)?.querySelector<HTMLButtonElement>('button')?.click();
      await settle(harness);
      maturityRequests()[0].flush(successEnvelope(exampleMaturityProjection()));
      await settle(harness);

      // Assert
      expect(spoken(maturityCard(root)?.querySelector('rf-amount'))).toBe(`cerca de ${money('1.673,40')}`);
    });

    it('enquanto o vencimento carrega, o cartão mostra o esqueleto e o resto da tela já aparece', async () => {
      // Arrange
      const { harness, root } = await open(`/investimentos/${ASSET_ID}`);
      assetRequest().flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));

      // Act
      await settle(harness);

      // Assert
      expect(maturityCard(root)?.querySelector('rf-skeleton')).not.toBeNull();
      expect(spoken(heroAmount(root))).toBe(money('1.587,71'));
      maturityRequests().forEach((request) => {
        request.flush(successEnvelope(exampleMaturityProjection()));
      });
    });
  });

  describe('estimado e projetado (CA-03, T-153)', () => {
    it('T-153 um depósito estimado mostra o aviso com o nome deste investimento e "cerca de" no número', async () => {
      // Arrange
      const estimated = todayWith((position, index) => ({ ...position, isEstimated: index === 0 }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: estimated });

      // Assert
      expect(notices(root)).toContain(
        'A inflação mais recente ainda não saiu. Usamos a última publicada para estimar QA-01 CDB XYZ 100% CDI.',
      );
      expect(spoken(heroAmount(root))).toBe(`cerca de ${money('1.587,71')}`);
    });

    it('I5 com depósito estimado a legenda da barra leva "cerca de" nos valores, menos em "Você colocou"', async () => {
      // Arrange
      const estimated = todayWith((position, index) => ({ ...position, isEstimated: index === 0 }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: estimated });

      // Assert
      const legend = Array.from(root.querySelectorAll('rf-detail-today rf-composition-bar dd')).map((value) =>
        text(value),
      );
      expect(legend[0]).not.toContain('cerca de');
      expect(legend[1]).toContain('cerca de');
    });

    it('I2 os avisos de hoje vêm depois da barra de composição, como manda o P9, e não entre o número e a barra', async () => {
      // Arrange
      const estimated = todayWith((position, index) => ({ ...position, isEstimated: index === 0 }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: estimated });

      // Assert
      const bar = root.querySelector('rf-detail-today rf-composition-bar');
      const notice = root.querySelector('rf-detail-today rf-notice');
      expect(notice).not.toBeNull();
      expect(bar && notice && bar.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('um depósito projetado em hoje mostra o aviso com a data e "cerca de" no número', async () => {
      // Arrange
      const projection = {
        ...todayWith((position) => ({ ...position, isProjected: true })),
        referenceDate: '2026-12-15',
      };

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2026-12-15`, {
        today: projection,
        todayDate: '2026-12-15',
      });

      // Assert
      expect(notices(root)).toContain(
        'Para 15/12/2026, supomos que o CDI e a inflação mais recentes se mantêm até lá. É uma estimativa, não uma garantia.',
      );
      expect(spoken(heroAmount(root))).toBe(`cerca de ${money('1.587,71')}`);
    });

    it('sem estimado nem projetado em hoje, não há aviso nem "cerca de" no número de hoje', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(root.querySelector('rf-detail-today rf-notice')).toBeNull();
      expect(spoken(heroAmount(root))).toBe(money('1.587,71'));
    });

    it('"cerca de" só vai nas linhas da tabela dos depósitos estimados ou projetados', async () => {
      // Arrange: o depósito mais antigo (segunda posição da fixture) é o estimado
      const estimated = todayWith((position, index) => ({ ...position, isEstimated: index === 1 }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: estimated });

      // Assert
      const [oldest, recent] = rows(root);
      expect(text(cell(oldest, 'Recebe hoje'))).toContain('cerca de');
      expect(text(cell(recent, 'Recebe hoje'))).not.toContain('cerca de');
    });
  });

  describe('"cerca de" nos valores da tabela de depósitos estimados ou projetados', () => {
    it('Rendeu, Imposto de Renda e IOF levam "cerca de" no depósito estimado ou projetado, no mesmo critério da legenda da barra', async () => {
      // Arrange: o mais antigo (índice 1) é estimado e o mais recente (índice 0) é projetado
      const uncertain = todayWith((position, index) => ({
        ...position,
        isEstimated: index === 1,
        isProjected: index === 0,
      }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: uncertain });

      // Assert
      const [oldest, recent] = rows(root);
      expect(text(cell(oldest, 'Rendeu'))).toContain(`cerca de +${NBSP}${money('103,50')}`);
      expect(text(cell(oldest, 'Rendeu'))).toContain(`cerca de −${NBSP}${money('18,11')} de Imposto de Renda`);
      expect(text(cell(recent, 'Rendeu'))).toContain(`cerca de −${NBSP}${money('2,48')} de IOF (40% do rendimento)`);
    });

    it('um depósito exato não leva "cerca de" em Rendeu, no Imposto de Renda nem no IOF', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      rows(root).forEach((row) => {
        expect(text(cell(row, 'Rendeu'))).not.toContain('cerca de');
      });
    });

    it('o valor depositado e os zeros não levam "cerca de", mesmo no depósito estimado', async () => {
      // Arrange
      const zeroed = todayWith((position) => ({
        ...position,
        isEstimated: true,
        grossYield: 0,
        taxAmount: 0,
        iofAmount: 0,
      }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: zeroed });

      // Assert
      rows(root).forEach((row) => {
        expect(text(cell(row, 'Depósito'))).not.toContain('cerca de');
        expect(text(cell(row, 'Rendeu'))).not.toContain('cerca de');
        expect(text(cell(row, 'Rendeu'))).toContain(money('0,00'));
      });
    });
  });

  describe('depósitos (CA-15, CA-16, T-146 a T-150)', () => {
    it('T-146 lista do mais antigo para o mais recente, com data, valor, alíquota, o que rendeu e o valor final', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      const [oldest, recent] = rows(root);
      expect(text(cell(oldest, 'Depósito'))).toBe(`${money('1.000,00')} em 01/06/2026`);
      expect(text(cell(oldest, 'Imposto de Renda'))).toContain('17,5%');
      expect(text(cell(oldest, 'Rendeu'))).toContain(`+${NBSP}${money('103,50')}`);
      expect(text(cell(oldest, 'Recebe hoje'))).toBe(money('1.085,39'));
      expect(text(cell(recent, 'Depósito'))).toBe(`${money('500,00')} em 18/11/2026`);
      expect(text(cell(recent, 'Recebe hoje'))).toBe(money('502,32'));
    });

    it('o ganho da coluna "Rendeu" usa a cor de ganho, e um rendimento negativo a cor de imposto (DESIGN 4.3)', async () => {
      // Arrange
      const projection = todayWith((position, index) => ({ ...position, grossYield: index === 1 ? 103.5 : -4.2 }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: projection });

      // Assert
      const amounts = rows(root).map((row) => cell(row, 'Rendeu').querySelector('.rf-detail-deposits__yield'));
      expect(amounts.map((amount) => amount?.classList.contains('rf-detail-deposits__yield--positive'))).toEqual([
        true,
        false,
      ]);
      expect(amounts.map((amount) => amount?.classList.contains('rf-detail-deposits__yield--negative'))).toEqual([
        false,
        true,
      ]);
    });

    it('a tabela tem o título "Seus depósitos" como <h2> e como <caption>', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(h2Texts(root)).toContain('Seus depósitos');
      expect(text(root.querySelector('rf-table caption'))).toBe('Seus depósitos');
    });

    it('T-147 nextTaxRate preenchido mostra "o imposto cai para X% em dd/mm/aaaa"', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      const [oldest, recent] = rows(root);
      expect(text(cell(oldest, 'Imposto de Renda'))).toBe('17,5% o imposto cai para 15% em 01/12/2026');
      expect(text(cell(recent, 'Imposto de Renda'))).toBe('22,5% o imposto cai para 20% em 17/05/2027');
    });

    it('T-147 nextTaxRate nulo não mostra nenhum texto de próxima faixa', async () => {
      // Arrange
      const noNext = todayWith((position) => ({ ...position, nextTaxRate: null, nextTaxRateDate: null }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: noNext });

      // Assert
      const [oldest] = rows(root);
      expect(text(cell(oldest, 'Imposto de Renda'))).toBe('17,5%');
      expect(root.textContent).not.toContain('o imposto cai para');
    });

    it('um depósito sem Imposto de Renda (alíquota 0) diz "sem Imposto de Renda" e não mostra linha de imposto', async () => {
      // Arrange
      const exempt = todayWith((position) => ({
        ...position,
        taxRate: 0,
        taxAmount: 0,
        nextTaxRate: null,
        nextTaxRateDate: null,
      }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: exempt });

      // Assert
      const [oldest] = rows(root);
      expect(text(cell(oldest, 'Imposto de Renda'))).toBe('sem Imposto de Renda');
      expect(text(cell(oldest, 'Rendeu'))).not.toContain('de Imposto de Renda');
    });

    it('mostra o Imposto de Renda do depósito como valor negativo', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      const [oldest] = rows(root);
      expect(text(cell(oldest, 'Rendeu'))).toContain(`−${NBSP}${money('18,11')} de Imposto de Renda`);
    });

    it('T-148 IOF maior que zero com iofFreeDate: a linha do IOF com a alíquota e a dica com a data', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      const recent = rows(root)[1];
      expect(text(cell(recent, 'Rendeu'))).toContain(`−${NBSP}${money('2,48')} de IOF (40% do rendimento)`);
      expect(text(cell(recent, 'Rendeu'))).toContain('o IOF deixa de ser cobrado em 18/12/2026');
    });

    it('T-149 IOF maior que zero com iofFreeDate nulo: a linha do IOF sem a dica', async () => {
      // Arrange
      const noFreeDate = todayWith((position) => ({ ...position, iofFreeDate: null }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: noFreeDate });

      // Assert
      const recent = rows(root)[1];
      expect(text(cell(recent, 'Rendeu'))).toContain('de IOF (40% do rendimento)');
      expect(root.textContent).not.toContain('deixa de ser cobrado');
    });

    it('T-150 IOF zero: nenhuma linha nem dica de IOF', async () => {
      // Arrange
      const noIof = todayWith((position) => ({ ...position, iofAmount: 0, iofRate: 0, iofFreeDate: null }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: noIof });

      // Assert
      for (const row of rows(root)) {
        expect(text(cell(row, 'Rendeu'))).not.toContain('IOF');
      }
    });
  });

  describe('Tesouro antes do vencimento (CA-17, T-151, T-152)', () => {
    it('T-151 Tesouro antes do vencimento: asterisco, "(veja a nota)" para leitor de tela e a nota', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, {
        asset: treasuryAsset(),
      });

      // Assert
      const hero = heroAmount(root);
      expect(text(hero.querySelector('.rf-amount__visual'))).toContain('*');
      expect(spoken(hero)).toBe(`${money('1.587,71')} (veja a nota)`);
      expect(text(root)).toContain(TREASURY_NOTE);
    });

    it('o valor final de cada depósito e o asterisco do Tesouro ficam num único elemento, para o asterisco não cair sozinho no celular', async () => {
      // Arrange
      const estimated = todayWith((position) => ({ ...position, isEstimated: true }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { asset: treasuryAsset(), today: estimated });

      // Assert
      for (const row of rows(root)) {
        const final = cell(row, 'Recebe hoje');
        expect(final.children).toHaveLength(1);
        expect(text(final.firstElementChild)).toMatch(/^cerca de R\$.*\*/);
      }
    });

    it('T-151 CDB antes do vencimento: nenhum asterisco e nenhuma nota', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(root.querySelector('.rf-amount__note')).toBeNull();
      expect(text(root)).not.toContain(TREASURY_NOTE);
      expect(spoken(heroAmount(root))).not.toContain('(veja a nota)');
    });

    it('T-152 Tesouro depois do vencimento: sem asterisco e sem nota', async () => {
      // Arrange
      const projection = { ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2035-06-01' };

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2035-06-01`, {
        asset: treasuryAsset(),
        today: projection,
        todayDate: '2035-06-01',
      });

      // Assert
      expect(root.querySelector('.rf-amount__note')).toBeNull();
      expect(text(root)).not.toContain(TREASURY_NOTE);
    });
  });

  describe('régua do Imposto de Renda (T-154)', () => {
    it('com nextTaxRate preenchido no depósito mais antigo, o título diz quando o imposto cai e para quanto', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(h2Texts(root)).toContain('Em 01/12/2026 o imposto do seu primeiro depósito cai para 15%');
      expect(root.querySelector('rf-tax-ruler')).not.toBeNull();
    });

    it('com nextTaxRate nulo no mais antigo, o título é "O imposto do seu primeiro depósito"', async () => {
      // Arrange
      const noNext = todayWith((position) => ({ ...position, nextTaxRate: null, nextTaxRateDate: null }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: noNext });

      // Assert
      expect(h2Texts(root)).toContain('O imposto do seu primeiro depósito');
    });

    it('a régua usa a alíquota do depósito mais antigo, não a do mais recente', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      const current = root.querySelector('rf-tax-ruler .rf-tax-ruler__step--current');
      expect(text(current)).toContain('17,5%');
      expect(text(current)).toContain('você está aqui');
    });

    it('sem régua quando o depósito mais antigo tem alíquota 0', async () => {
      // Arrange
      const exempt = todayWith((position) => ({
        ...position,
        taxRate: 0,
        taxAmount: 0,
        nextTaxRate: null,
        nextTaxRateDate: null,
      }));

      // Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: exempt });

      // Assert
      expect(root.querySelector('rf-tax-ruler')).toBeNull();
      expect(text(root)).not.toContain('primeiro depósito');
    });
  });

  describe('sem depósito na data (T-157)', () => {
    it('sem ?data=: "Nenhum depósito ainda." e o botão "Registrar depósito", sem totais', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, { today: emptyProjection() });

      // Assert
      expect(text(root)).toContain('Nenhum depósito ainda.');
      expect(buttonNamed(root, 'Registrar depósito')).toBeDefined();
      expect(buttonNamed(root, 'Registrar depósito')?.getAttribute('href')).toBe(
        `/depositos/novo?investimento=${ASSET_ID}`,
      );
      expect(root.querySelector('rf-amount')).toBeNull();
      expect(root.querySelector('rf-composition-bar')).toBeNull();
      expect(root.querySelector('rf-table')).toBeNull();
      expect(text(root.querySelector('.rf-detail__meta'))).toBe('CDB · 100% do CDI · vence em 01/06/2027');
    });

    it('com ?data=: "Nenhum depósito deste investimento até dd/mm/aaaa." e o seletor continua', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2026-01-01`, {
        today: emptyProjection('2026-01-01'),
        todayDate: '2026-01-01',
      });

      // Assert
      expect(text(root)).toContain('Nenhum depósito deste investimento até 01/01/2026.');
      expect(dateInput(root).value).toBe('2026-01-01');
      expect(buttonNamed(root, 'Ver os valores mais recentes')).toBeDefined();
      expect(root.querySelector('rf-amount')).toBeNull();
    });
  });

  describe('<h1>, carregamento e título da aba (T-156)', () => {
    it('mostra o <h1> "Investimento", o seletor e o esqueleto com aria-busy, sem nenhum valor, enquanto carrega', async () => {
      // Arrange e Act
      const { harness, root } = await open(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(text(root.querySelector('h1'))).toBe('Investimento');
      expect(dateInput(root)).toBeDefined();
      expect(root.querySelector('[aria-busy="true"] rf-skeleton')).not.toBeNull();
      expect(root.textContent).not.toContain('R$');
      assetRequest().flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle(harness);
      maturityRequests().forEach((request) => {
        request.flush(successEnvelope(exampleMaturityProjection()));
      });
    });

    it('I1b reserva no cabeçalho a linha de descrição e os dois botões enquanto o investimento carrega, e os troca sem criar outro bloco', async () => {
      // Arrange
      const { harness, root } = await open(`/investimentos/${ASSET_ID}`);

      // Assert: carregando
      const meta = root.querySelector('.rf-detail__meta');
      const actions = root.querySelector('.rf-detail__actions');
      expect(meta?.querySelector('rf-skeleton')).not.toBeNull();
      expect(actions?.querySelectorAll('rf-skeleton')).toHaveLength(2);
      expect(actions?.querySelectorAll('a, button')).toHaveLength(0);

      // Act
      assetRequest().flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle(harness);
      maturityRequests().forEach((request) => {
        request.flush(successEnvelope(exampleMaturityProjection()));
      });
      await settle(harness);

      // Assert: carregado, no mesmo lugar e sem esqueleto
      expect(root.querySelector('.rf-detail__meta')).toBe(meta);
      expect(root.querySelector('.rf-detail__actions')).toBe(actions);
      expect(meta?.querySelector('rf-skeleton')).toBeNull();
      expect(actions?.querySelectorAll('rf-skeleton')).toHaveLength(0);
      expect(actions?.querySelectorAll('a')).toHaveLength(2);
      expect(text(meta ?? null)).toContain('vence em');
    });

    it('I1b não reserva o cabeçalho do investimento quando a página é um 404', async () => {
      // Arrange
      const { harness, root } = await open(`/investimentos/${ASSET_ID}`);
      const notFound = errorEnvelope(404, 'Não encontramos este investimento.');

      // Act
      assetRequest().flush(notFound, { status: 404, statusText: 'Not Found' });
      projectionRequest(null).flush(notFound, { status: 404, statusText: 'Not Found' });
      await settle(harness);

      // Assert
      expect(root.querySelector('.rf-detail__head rf-skeleton')).toBeNull();
      expect(root.querySelector('.rf-detail__actions')).toBeNull();
    });

    it('é o mesmo <h1> do carregamento até os dados, e passa a ser o nome do investimento', async () => {
      // Arrange
      const { harness, root } = await open(`/investimentos/${ASSET_ID}`);
      const before = root.querySelector('h1');

      // Act
      assetRequest().flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle(harness);
      maturityRequests().forEach((request) => {
        request.flush(successEnvelope(exampleMaturityProjection()));
      });
      await settle(harness);

      // Assert
      expect(root.querySelector('h1')).toBe(before);
      expect(text(before)).toBe('QA-01 CDB XYZ 100% CDI');
      expect(root.querySelector('[aria-busy="true"]')).toBeNull();
    });

    it('o título da aba é "Investimento — Rende" ao carregar e o nome do investimento quando ele chega', async () => {
      // Arrange
      const title = TestBed.inject(Title);
      const { harness } = await open(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(title.getTitle()).toBe('Investimento — Rende');

      // Act
      assetRequest().flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle(harness);
      maturityRequests().forEach((request) => {
        request.flush(successEnvelope(exampleMaturityProjection()));
      });
      await settle(harness);

      // Assert
      expect(title.getTitle()).toBe('QA-01 CDB XYZ 100% CDI — Rende');
    });

    it('T-156 404 do investimento: o <h1> "Investimento não encontrado", a frase, o link e o título da aba', async () => {
      // Arrange
      const { harness, root } = await open(`/investimentos/${ASSET_ID}`);
      const before = root.querySelector('h1');
      const notFound = errorEnvelope(404, 'Não encontramos este investimento.');

      // Act
      assetRequest().flush(notFound, { status: 404, statusText: 'Not Found' });
      projectionRequest(null).flush(notFound, { status: 404, statusText: 'Not Found' });
      await settle(harness);

      // Assert
      expect(root.querySelector('h1')).toBe(before);
      expect(text(before)).toBe('Investimento não encontrado');
      expect(text(root)).toContain('Não encontramos este investimento.');
      expect(buttonNamed(root, 'Ir para o início')?.getAttribute('href')).toBe('/inicio');
      expect(TestBed.inject(Title).getTitle()).toBe('Investimento não encontrado — Rende');
      expect(root.querySelector('[role="alert"]')).toBeNull();
      expect(root.querySelector('input[type="date"]')).toBeNull();
    });
  });

  describe('T-491 com o que uma lista já carregou', () => {
    const NAME = 'QA-01 CDB XYZ 100% CDI';
    let setTitle: MockInstance<Title['setTitle']>;

    beforeEach(() => {
      setTitle = vi.spyOn(TestBed.inject(Title), 'setTitle');
      const portfolio = TestBed.inject(PortfolioStore);
      portfolio.remember([readInvestmentAsset(exampleAsset())], portfolio.readingStarted());
    });

    it('mostra só o nome, o tipo, a taxa e o vencimento; os botões e os valores esperam a API', async () => {
      // Act
      const { root } = await open(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(text(root.querySelector('h1'))).toBe(NAME);
      expect(text(root.querySelector('.rf-detail__meta'))).toBe('CDB · 100% do CDI · vence em 01/06/2027');
      expect(root.querySelectorAll('.rf-detail__actions a')).toHaveLength(0);
      expect(root.querySelectorAll('.rf-detail__actions rf-skeleton')).toHaveLength(2);
      expect(root.querySelector('[aria-busy="true"] rf-skeleton')).not.toBeNull();
      expect(root.textContent).not.toContain('R$');
      assetRequest();
      projectionRequest(null);
    });

    it('com a resposta igual, o título não é escrito de novo, na tela nem na aba', async () => {
      // Arrange
      const { harness, root } = await open(`/investimentos/${ASSET_ID}`);
      const heading = root.querySelector('h1') as HTMLElement;
      const changes = new MutationObserver(() => undefined);
      changes.observe(heading, { childList: true, characterData: true, subtree: true });

      // Act
      assetRequest().flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle(harness);
      maturityRequests();

      // Assert
      expect(text(root.querySelector('.rf-detail__meta'))).toContain('2 depósitos');
      expect(changes.takeRecords()).toEqual([]);
      expect(setTitle.mock.calls).toEqual([[`${NAME} — Rende`]]);
    });

    it('o que vem da API substitui o que veio da lista, e é o que a próxima visita mostra', async () => {
      // Arrange
      const { harness, root } = await open(`/investimentos/${ASSET_ID}`);

      // Act
      assetRequest().flush(successEnvelope({ ...exampleAsset(), name: 'Mudado em outra aba' }));
      await settle(harness);
      maturityRequests();
      projectionRequest(null);

      // Assert
      expect(text(root.querySelector('h1'))).toBe('Mudado em outra aba');
      expect(TestBed.inject(PortfolioStore).known()[ASSET_ID]?.name).toBe('Mudado em outra aba');
    });

    it.each([
      [404, 'Investimento não encontrado'],
      [500, 'Investimento'],
    ])('com %s na leitura, mostra "%s", sem o nome da lista', async (status, title) => {
      // Arrange
      const { harness, root } = await open(`/investimentos/${ASSET_ID}`);
      const failure = { status, statusText: 'Erro' };

      // Act
      assetRequest().flush(errorEnvelope(status, 'Falhou.'), failure);
      projectionRequest(null).flush(errorEnvelope(status, 'Falhou.'), failure);
      await settle(harness);

      // Assert
      expect(text(root.querySelector('h1'))).toBe(title);
      expect(text(root)).not.toContain(NAME);
      expect(root.querySelector('.rf-detail__meta')).toBeNull();
      expect(TestBed.inject(Title).getTitle()).toBe(`${title} — Rende`);
    });
  });

  describe('id que não é um GUID (QA-W3-01)', () => {
    it.each<[string, string]>([
      ['abc', 'abc'],
      ['0', '0'],
      ['-1', '-1'],
      ['espaço (%20)', '%20'],
      ['500 caracteres', 'a'.repeat(500)],
      ['byte nulo (%00)', '%00'],
      ['GUID com um dígito a menos', '24e7dc84-5fd4-4f14-91de-7a2e4156cad'],
    ])('trata o id %s como investimento não encontrado, sem chamar a API', async (_name, id) => {
      // Arrange e Act
      const { root } = await open(`/investimentos/${id}?data=2026-09-01`);

      // Assert
      httpMock.expectNone(() => true);
      expect(text(root.querySelector('h1'))).toBe('Investimento não encontrado');
      expect(text(root)).toContain('Não encontramos este investimento.');
      expect(buttonNamed(root, 'Ir para o início')?.getAttribute('href')).toBe('/inicio?data=2026-09-01');
      expect(buttonNamed(root, 'Tentar de novo')).toBeUndefined();
      expect(TestBed.inject(Title).getTitle()).toBe('Investimento não encontrado — Rende');
      expect(root.querySelector('[role="alert"]')).toBeNull();
      expect(root.querySelector('input[type="date"]')).toBeNull();
    });

    it('aceita o GUID em maiúsculas e chama a API', async () => {
      // Arrange e Act
      await open(`/investimentos/${ASSET_ID.toUpperCase()}`);

      // Assert: a API aceita as maiúsculas; o pedido sai com o id como veio
      const upper = ASSET_ID.toUpperCase();
      httpMock.expectOne((req) => req.url === `/api/Assets/${upper}`);
      httpMock.expectOne((req) => req.url === `/api/Assets/${upper}/projection`);
    });
  });

  describe('erro de leitura (CA-05, T-145)', () => {
    const MESSAGE =
      'Não foi possível calcular o investimento "Reserva". Não temos a cotação do CDI de 30/10/2026. Escolha uma data até esse dia.';

    function failWith400(request: TestRequest): void {
      request.flush(errorEnvelope(400, MESSAGE), { status: 400, statusText: 'Bad Request' });
    }

    /** O investimento chega, a projeção de hoje falha e o pedido do vencimento (que sai sozinho) é descartado. */
    async function openWithFailedToday(
      url: string,
      referenceDate: string | null = null,
    ): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
      const opened = await open(url);
      assetRequest().flush(successEnvelope(exampleAsset()));
      failWith400(projectionRequest(referenceDate));
      await settle(opened.harness);
      maturityRequests();
      return opened;
    }

    it('T-145 400 na projeção da data: aviso com a mensagem da API e "Tentar de novo", com o <h1> "Investimento" e o seletor', async () => {
      // Arrange e Act
      const { root } = await openWithFailedToday(`/investimentos/${ASSET_ID}?data=2026-11-02`, '2026-11-02');

      // Assert
      expect(text(root.querySelector('[role="alert"]'))).toBe(MESSAGE);
      expect(buttonNamed(root, 'Tentar de novo')).toBeDefined();
      expect(text(root.querySelector('h1'))).toBe('Investimento');
      expect(dateInput(root).value).toBe('2026-11-02');
      expect(root.querySelector('rf-amount')).toBeNull();
    });

    it('I4 (UI-05) 400 na projeção da data oferece "Escolher outra data", que leva o foco ao campo de data', async () => {
      // Arrange
      const { harness, root } = await openWithFailedToday(`/investimentos/${ASSET_ID}?data=2026-11-02`, '2026-11-02');
      const input = dateInput(root);

      // Act
      buttonNamed(root, 'Escolher outra data')?.click();
      await settle(harness);

      // Assert
      expect(buttonNamed(root, 'Tentar de novo')).toBeDefined();
      expect(document.activeElement).toBe(input);
    });

    it('I4 (UI-05) erro de conexão não sugere outra data', async () => {
      // Arrange
      const { harness, root } = await open(`/investimentos/${ASSET_ID}`);

      // Act
      assetRequest().error(new ProgressEvent('error'));
      projectionRequest(null).error(new ProgressEvent('error'));
      await settle(harness);

      // Assert
      expect(buttonNamed(root, 'Tentar de novo')).toBeDefined();
      expect(buttonNamed(root, 'Escolher outra data')).toBeUndefined();
    });

    it('T-145 erro de conexão na leitura do investimento mostra a mensagem de conexão', async () => {
      // Arrange
      const { harness, root } = await open(`/investimentos/${ASSET_ID}`);

      // Act
      assetRequest().error(new ProgressEvent('error'));
      projectionRequest(null).error(new ProgressEvent('error'));
      await settle(harness);

      // Assert
      expect(text(root.querySelector('[role="alert"]'))).toBe(
        'Não conseguimos carregar seus investimentos. Seus dados continuam salvos.',
      );
    });

    it('T-145 "Tentar de novo" recarrega o investimento e a projeção de hoje e leva o foco ao <h1>', async () => {
      // Arrange
      const { harness, root } = await openWithFailedToday(`/investimentos/${ASSET_ID}`);

      // Act
      buttonNamed(root, 'Tentar de novo')?.click();
      await settle(harness);

      // Assert
      assetRequest().flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      expect(document.activeElement).toBe(root.querySelector('h1'));
      expect(root.querySelector('h1')?.getAttribute('tabindex')).toBe('-1');
      await settle(harness);
      maturityRequests().forEach((request) => {
        request.flush(successEnvelope(exampleMaturityProjection()));
      });
    });

    it('se o erro voltar depois de "Tentar de novo", o aviso novo aparece com role="alert"', async () => {
      // Arrange
      const { harness, root } = await openWithFailedToday(`/investimentos/${ASSET_ID}`);
      buttonNamed(root, 'Tentar de novo')?.click();
      await settle(harness);

      // Act
      assetRequest().flush(successEnvelope(exampleAsset()));
      failWith400(projectionRequest(null));
      await settle(harness);
      maturityRequests();

      // Assert
      expect(text(root.querySelector('[role="alert"]'))).toBe(MESSAGE);
    });

    it('"Tentar de novo" com a resposta presa mostra o esqueleto, sem alerta nem botão; a segunda falha cria um alerta novo', async () => {
      // Arrange
      const { harness, root } = await openWithFailedToday(`/investimentos/${ASSET_ID}`);
      const heading = root.querySelector('h1');
      const input = dateInput(root);
      const firstAlert = root.querySelector('[role="alert"]');

      // Act
      const retry = buttonNamed(root, 'Tentar de novo');
      retry?.focus();
      retry?.click();
      await settle(harness);

      // Assert: enquanto relê, só o esqueleto; o título e o seletor são os mesmos, e o foco fica no título
      const expectLoading = (): void => {
        expect(root.querySelector('rf-detail-skeleton')).not.toBeNull();
        expect(root.querySelector('[role="alert"]')).toBeNull();
        expect(buttonNamed(root, 'Tentar de novo')).toBeUndefined();
        expect(root.querySelector('h1')).toBe(heading);
        expect(dateInput(root)).toBe(input);
        expect(document.activeElement).toBe(heading);
      };
      expectLoading();

      // Act: só o investimento responde
      assetRequest().flush(successEnvelope(exampleAsset()));
      await settle(harness);
      maturityRequests();

      // Assert
      expectLoading();

      // Act: a projeção falha de novo
      failWith400(projectionRequest(null));
      await settle(harness);

      // Assert: um alerta novo, para o leitor de tela anunciar
      const secondAlert = root.querySelector('[role="alert"]');
      expect(text(secondAlert)).toBe(MESSAGE);
      expect(secondAlert).not.toBe(firstAlert);
      expect(document.activeElement).toBe(heading);

      // Act: a terceira responde
      buttonNamed(root, 'Tentar de novo')?.click();
      await settle(harness);
      assetRequest().flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle(harness);
      maturityRequests().forEach((request) => {
        request.flush(successEnvelope(exampleMaturityProjection()));
      });
      await settle(harness);

      // Assert
      expect(spoken(heroAmount(root))).toBe(money('1.587,71'));
      expect(root.querySelector('[role="alert"]')).toBeNull();
      expect(root.querySelector('h1')).toBe(heading);
      expect(dateInput(root)).toBe(input);
      expect(document.activeElement).toBe(heading);
    });

    it('com as duas leituras em erro, o alerta só volta quando nenhuma está a caminho', async () => {
      // Arrange
      const { harness, root } = await open(`/investimentos/${ASSET_ID}`);
      assetRequest().error(new ProgressEvent('error'));
      projectionRequest(null).error(new ProgressEvent('error'));
      await settle(harness);
      buttonNamed(root, 'Tentar de novo')?.click();
      await settle(harness);

      // Act: o investimento falha de novo, com a projeção ainda presa
      assetRequest().error(new ProgressEvent('error'));
      await settle(harness);

      // Assert
      expect(root.querySelector('rf-detail-skeleton')).not.toBeNull();
      expect(root.querySelector('[role="alert"]')).toBeNull();
      expect(buttonNamed(root, 'Tentar de novo')).toBeUndefined();

      // Act
      projectionRequest(null).error(new ProgressEvent('error'));
      await settle(harness);

      // Assert
      expect(text(root.querySelector('[role="alert"]'))).toBe(
        'Não conseguimos carregar seus investimentos. Seus dados continuam salvos.',
      );
    });

    it('anuncia "Valores de dd/mm/aaaa" quando "Tentar de novo" dá certo', async () => {
      // Arrange
      const { harness, root } = await openWithFailedToday(`/investimentos/${ASSET_ID}`);
      const announce = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
      buttonNamed(root, 'Tentar de novo')?.click();
      await settle(harness);

      // Act
      assetRequest().flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle(harness);
      maturityRequests().forEach((request) => {
        request.flush(successEnvelope(exampleMaturityProjection()));
      });

      // Assert
      expect(announce).toHaveBeenCalledWith('Valores de 30/11/2026', 'polite');
    });
  });

  describe('troca de data (UI-08, J-02)', () => {
    it('aplicar outra data navega para ?data=, pede a projeção com ela e mantém o foco no mesmo campo', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}`);
      const input = dateInput(root);
      input.focus();

      // Act
      submitDate(input, '2026-10-30');
      await settle(harness);

      // Assert
      expect(router.url).toBe(`/investimentos/${ASSET_ID}?data=2026-10-30`);
      const request = projectionRequest('2026-10-30');
      expect(dateInput(root)).toBe(input);
      expect(document.activeElement).toBe(input);
      request.flush(successEnvelope({ ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2026-10-30' }));
      await settle(harness);
      expect(dateInput(root)).toBe(input);
      expect(document.activeElement).toBe(input);
    });

    it('mantém os valores anteriores com aria-busy até a resposta da nova data chegar, sem esqueleto e sem refazer o vencimento', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Act
      submitDate(dateInput(root), '2026-10-30');
      await settle(harness);

      // Assert
      expect(root.querySelector('[aria-busy="true"]')).not.toBeNull();
      // O esqueleto do gráfico (as leituras dele ficam sem resposta neste teste) não é o dos valores.
      expect(root.querySelector('rf-skeleton:not(.rf-detail-projection-chart__skeleton)')).toBeNull();
      expect(spoken(heroAmount(root))).toBe(money('1.587,71'));
      httpMock.expectNone(ASSET_URL);
      expect(maturityRequests()).toHaveLength(0);
      projectionRequest('2026-10-30').flush(
        successEnvelope({ ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2026-10-30' }),
      );
    });

    it('depois da troca o LiveAnnouncer recebe "Valores de dd/mm/aaaa"', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}`);
      const announce = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
      expect(announce).not.toHaveBeenCalled();

      // Act
      submitDate(dateInput(root), '2026-10-30');
      await settle(harness);
      projectionRequest('2026-10-30').flush(
        successEnvelope({ ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2026-10-30' }),
      );
      await settle(harness);

      // Assert
      expect(announce).toHaveBeenCalledTimes(1);
      expect(announce).toHaveBeenCalledWith('Valores de 30/10/2026', 'polite');
    });

    it('não anuncia nada no primeiro carregamento da página', async () => {
      // Arrange
      const announce = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');

      // Act
      await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(announce).not.toHaveBeenCalled();
    });

    it('"Ver os valores mais recentes" tira o ?data= e leva o foco ao campo de data', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2026-10-30`, {
        today: { ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2026-10-30' },
        todayDate: '2026-10-30',
      });
      const input = dateInput(root);

      // Act
      buttonNamed(root, 'Ver os valores mais recentes')?.click();
      await settle(harness);

      // Assert
      expect(router.url).toBe(`/investimentos/${ASSET_ID}`);
      const request = projectionRequest(null);
      expect(document.activeElement).toBe(input);
      request.flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle(harness);
      expect(dateInput(root)).toBe(input);
      expect(document.activeElement).toBe(input);
      expect(buttonNamed(root, 'Ver os valores mais recentes')).toBeUndefined();
    });

    it('retira ?data=2025-02-29 (formato certo, dia que não existe) da URL com replaceUrl e pede a projeção sem data', async () => {
      // Arrange
      const navigate = vi.spyOn(router, 'navigate');

      // Act
      const { harness } = await open(`/investimentos/${ASSET_ID}?data=2025-02-29`);

      // Assert
      assetRequest().flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle(harness);
      maturityRequests().forEach((request) => {
        request.flush(successEnvelope(exampleMaturityProjection()));
      });
      expect(router.url).toBe(`/investimentos/${ASSET_ID}`);
      expect(navigate).toHaveBeenCalledWith(
        [],
        expect.objectContaining({ queryParams: { data: null }, replaceUrl: true }),
      );
    });

    it('retira ?data=30-10-2026 da URL com replaceUrl e pede a projeção sem data', async () => {
      // Arrange
      const navigate = vi.spyOn(router, 'navigate');

      // Act
      const { harness } = await open(`/investimentos/${ASSET_ID}?data=30-10-2026`);

      // Assert
      assetRequest().flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle(harness);
      maturityRequests().forEach((request) => {
        request.flush(successEnvelope(exampleMaturityProjection()));
      });
      expect(router.url).toBe(`/investimentos/${ASSET_ID}`);
      expect(navigate).toHaveBeenCalledWith(
        [],
        expect.objectContaining({ queryParams: { data: null }, replaceUrl: true }),
      );
    });
  });

  it('anuncia a confirmação de gravação e não a mostra ao voltar sem state', async () => {
    // Arrange
    const harness = await RouterTestingHarness.create();
    const announce = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');

    // Act
    await router.navigateByUrl(`/investimentos/${ASSET_ID}`, { state: { confirmation: 'Investimento cadastrado.' } });
    await settle(harness);
    assetRequest().flush(successEnvelope(exampleAsset()));
    projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
    await settle(harness);
    maturityRequests().forEach((request) => {
      request.flush(successEnvelope(exampleMaturityProjection()));
    });
    await settle(harness);
    const confirmation = Array.from((harness.routeNativeElement as HTMLElement).querySelectorAll('rf-notice')).find(
      (notice) => text(notice).includes('Investimento cadastrado.'),
    );

    // Assert
    expect(text(confirmation ?? null)).toBe('Investimento cadastrado.');
    expect(announce).toHaveBeenCalledWith('Investimento cadastrado.', 'polite');

    // Act
    await router.navigateByUrl('/inicio');
    await router.navigateByUrl(`/investimentos/${ASSET_ID}`);
    await settle(harness);

    // Assert
    const returnedRoot = harness.routeNativeElement as HTMLElement;
    expect(
      Array.from(returnedRoot.querySelectorAll('rf-notice')).some((notice) =>
        text(notice).includes('Investimento cadastrado.'),
      ),
    ).toBe(false);
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
    httpMock
      .expectOne((req) => req.url === PROJECTION_URL && !req.params.has('referenceDate'))
      .flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
    await settle(harness);
    maturityRequests().forEach((request) => {
      request.flush(successEnvelope(exampleMaturityProjection()));
    });
    await settle(harness);
    expect(
      Array.from((harness.routeNativeElement as HTMLElement).querySelectorAll('rf-notice')).some((notice) =>
        text(notice).includes('Investimento cadastrado.'),
      ),
    ).toBe(false);
  });

  describe('gráfico de projeção (decisão 1, P7, T-292 a T-298)', () => {
    const CHART = 'rf-detail-projection-chart';

    /** As leituras do gráfico que ainda esperam resposta: as com data que não é a do vencimento. */
    function chartRequests(maturityDate = '2027-06-01'): TestRequest[] {
      return httpMock.match(
        (req) =>
          req.url === PROJECTION_URL &&
          req.params.has('referenceDate') &&
          req.params.get('referenceDate') !== maturityDate,
      );
    }

    /** Responde cada leitura com o valor líquido 1000, 1010, 1020... na ordem das datas (`offset` é a posição da 1ª), e a flag escolhida. */
    function answerChart(
      requests: TestRequest[],
      flags: { projected?: boolean; estimated?: boolean } = {},
      failing: readonly number[] = [],
      offset = 0,
    ): void {
      requests.forEach((request, position) => {
        const index = offset + position;
        if (failing.includes(index)) {
          request.flush(errorEnvelope(500, 'Falha.'), { status: 500, statusText: 'Server Error' });
          return;
        }
        const date = request.request.params.get('referenceDate') ?? '';
        request.flush(successEnvelope(exampleChartProjection(date, 1000 + index * 10, flags)));
      });
    }

    function chart(root: HTMLElement): HTMLElement | null {
      return root.querySelector<HTMLElement>(CHART);
    }

    function chartRows(root: HTMLElement): string[][] {
      return Array.from(root.querySelectorAll<HTMLElement>(`${CHART} tbody tr`)).map((row) =>
        Array.from(row.querySelectorAll('td')).map((cell) => text(cell)),
      );
    }

    /** O vencimento sem projeção nem estimativa, como o de um prefixado (RN-12: a API nunca marca projetado nele). */
    function exactMaturity(): AssetProjectionResponse {
      const base = exampleMaturityProjection();
      return { ...base, positions: (base.positions ?? []).map((position) => ({ ...position, isProjected: false })) };
    }

    it('T-292 a seção fica logo abaixo dos dois cartões e antes dos depósitos, e a página faz 14 leituras a mais', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Act
      const requests = chartRequests();
      answerChart(requests);
      await settle(harness);

      // Assert
      expect(requests).toHaveLength(14);
      const sections = Array.from(
        root.querySelectorAll('.rf-detail__cards, rf-detail-projection-chart, rf-detail-deposits'),
      );
      expect(
        sections.map((section) => (section.tagName.toLowerCase() === 'div' ? 'cards' : section.tagName.toLowerCase())),
      ).toEqual(['cards', CHART, 'rf-detail-deposits']);
      expect(text(chart(root)?.querySelector('h2') ?? null)).toBe('Quanto você receberia ao longo do tempo');
    });

    it('enquanto as leituras chegam mostra o esqueleto do gráfico, e os cartões e os depósitos já estão na tela', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Assert
      expect(chart(root)?.querySelector('rf-skeleton')).not.toBeNull();
      expect(chart(root)?.querySelector('svg[role="img"]')).toBeNull();
      expect(spoken(heroAmount(root))).toBe(money('1.587,71'));
      expect(root.querySelector('rf-detail-deposits')).not.toBeNull();
      chartRequests();
    });

    it('T-295 a tabela tem uma linha por ponto da API, com o depósito na data dele e o vencimento projetado com "cerca de"', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Act
      answerChart(chartRequests());
      await settle(harness);

      // Assert: 14 leituras, o ponto de hoje (30/11/2026) e o vencimento
      const rows = chartRows(root);
      expect(rows).toHaveLength(16);
      expect(rows[0]).toEqual([`01/06/2026, depósito de ${money('1.000,00')}`, money('1.000,00')]);
      expect(rows[6]).toEqual(['17/11/2026', money('1.060,00')]);
      expect(rows[7]).toEqual([`18/11/2026, depósito de ${money('500,00')}`, money('1.070,00')]);
      expect(rows[8]).toEqual(['30/11/2026', money('1.587,71')]);
      expect(rows[15]).toEqual(['01/06/2027', `cerca de ${money('1.673,40')}`]);
    });

    it('o marcador "hoje" mostra o mesmo valor do cartão, e o vencimento o mesmo do cartão do vencimento', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Act
      answerChart(chartRequests());
      await settle(harness);

      // Assert
      expect(text(chart(root)?.querySelector('.rf-detail-projection-chart__today-label') ?? null)).toBe(
        `hoje ${money('1.587,71')}`,
      );
      expect(text(chart(root)?.querySelector('.rf-detail-projection-chart__maturity') ?? null)).toBe(
        `vencimento cerca de ${money('1.673,40')}`,
      );
      expect(root.querySelectorAll(`${CHART} .rf-detail-projection-chart__today`)).toHaveLength(1);
    });

    it('T-294 pontos projetados pela API: linha tracejada e a frase da parte tracejada', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}`);
      const requests = chartRequests();

      // Act: a partir da 9ª data (dezembro de 2026) a API marca projetado
      answerChart(requests.slice(0, 8));
      answerChart(requests.slice(8), { projected: true }, [], 8);
      await settle(harness);

      // Assert
      expect(root.querySelectorAll(`${CHART} .rf-detail-projection-chart__segment--dashed`).length).toBeGreaterThan(0);
      expect(root.querySelectorAll(`${CHART} .rf-detail-projection-chart__segment--solid`).length).toBeGreaterThan(0);
      expect(text(chart(root))).toContain(
        'A parte tracejada supõe que o CDI e a inflação mais recentes se mantêm até o vencimento.',
      );
    });

    it('T-294 prefixado: nada projetado em nenhum ponto, a linha é toda cheia e a frase da parte tracejada não aparece', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}`, { maturity: exactMaturity() });

      // Act
      answerChart(chartRequests());
      await settle(harness);

      // Assert
      expect(root.querySelectorAll(`${CHART} .rf-detail-projection-chart__segment--dashed`)).toHaveLength(0);
      expect(text(chart(root))).toContain('Cada ponto é o que você receberia se resgatasse naquele dia.');
      expect(text(chart(root))).not.toContain('A parte tracejada');
      expect(chartRows(root)[15][1]).toBe(money('1.673,40'));
    });

    it('T-294 IPCA+ com ponto estimado: aviso de estimativa no gráfico e "cerca de" na tabela', async () => {
      // Arrange
      const asset = { ...exampleAsset(), indexType: 'Ipca' as const };
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}`, { asset });
      const requests = chartRequests();

      // Act
      answerChart(requests.slice(0, 10));
      answerChart(requests.slice(10), { projected: true, estimated: true }, [], 10);
      await settle(harness);

      // Assert
      const notice = Array.from(root.querySelectorAll(`${CHART} rf-notice`)).map((element) => text(element));
      expect(notice).toEqual([
        'A inflação mais recente ainda não saiu. Usamos a última publicada para estimar QA-01 CDB XYZ 100% CDI.',
      ]);
      expect(chartRows(root)[8][1]).toBe(money('1.587,71'));
      expect(chartRows(root)[11][1]).toBe(`cerca de ${money('1.100,00')}`);
    });

    it('Tesouro antes do vencimento: asterisco nos pontos e a nota citada embaixo do gráfico', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}`, {
        asset: treasuryAsset(),
        maturity: { ...exactMaturity(), referenceDate: '2035-05-15' },
      });

      // Act
      answerChart(chartRequests('2035-05-15'));
      await settle(harness);

      // Assert
      const notes = Array.from(root.querySelectorAll(`${CHART} .rf-detail-projection-chart__note`)).map((note) =>
        text(note),
      );
      expect(notes).toContain(TREASURY_NOTE);
      expect(chartRows(root)[0][1]).toBe(`${money('1.000,00')}* (veja a nota)`);
      expect(chartRows(root).at(-1)?.[1]).toBe(money('1.673,40'));
    });

    it('QA-W5-B02 Tesouro já vencido: nenhuma linha da tabela leva asterisco e a nota não aparece embaixo do gráfico', async () => {
      // Arrange
      const matured = { ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2035-06-01' };
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2035-06-01`, {
        asset: treasuryAsset(),
        today: matured,
        todayDate: '2035-06-01',
        maturity: { ...exactMaturity(), referenceDate: '2035-05-15' },
      });

      // Act
      answerChart(chartRequests('2035-05-15'));
      await settle(harness);

      // Assert
      const notes = Array.from(root.querySelectorAll(`${CHART} .rf-detail-projection-chart__note`)).map((note) =>
        text(note),
      );
      expect(notes).not.toContain(TREASURY_NOTE);
      expect(text(chart(root))).not.toContain('*');
      expect(text(chart(root))).not.toContain('veja a nota');
      expect(chartRows(root).length).toBeGreaterThan(2);
    });

    it('T-296 investimento vencido: linha toda cheia e sem o marcador "hoje"', async () => {
      // Arrange
      const matured = { ...exactMaturity(), referenceDate: '2027-06-01' };
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2027-06-01`, {
        today: matured,
        todayDate: '2027-06-01',
        maturity: exactMaturity(),
      });

      // Act
      answerChart(chartRequests());
      await settle(harness);

      // Assert
      expect(chart(root)?.querySelector('svg[role="img"]')).not.toBeNull();
      expect(root.querySelectorAll(`${CHART} .rf-detail-projection-chart__segment--dashed`)).toHaveLength(0);
      expect(root.querySelector(`${CHART} .rf-detail-projection-chart__today`)).toBeNull();
      expect(root.querySelector(`${CHART} .rf-detail-projection-chart__today-label`)).toBeNull();
    });

    it('T-296 data escolhida depois do vencimento: os mesmos pontos, sem marcador', async () => {
      // Arrange
      const later = { ...exactMaturity(), referenceDate: '2027-06-01' };
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2027-08-01`, {
        today: later,
        todayDate: '2027-08-01',
        maturity: exactMaturity(),
      });

      // Act
      answerChart(chartRequests());
      await settle(harness);

      // Assert
      expect(chartRows(root)).toHaveLength(15);
      expect(root.querySelector(`${CHART} .rf-detail-projection-chart__today`)).toBeNull();
    });

    it('T-296 data escolhida antes do primeiro depósito: o gráfico é o mesmo, sem marcador', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}?data=2026-05-01`, {
        today: emptyProjection('2026-05-01'),
        todayDate: '2026-05-01',
      });

      // Act
      answerChart(chartRequests());
      await settle(harness);

      // Assert
      expect(text(root)).toContain('Nenhum depósito deste investimento até 01/05/2026.');
      expect(chartRows(root)).toHaveLength(15);
      expect(root.querySelector(`${CHART} .rf-detail-projection-chart__today`)).toBeNull();
    });

    it('sem nenhum depósito não há gráfico nem leitura dele', async () => {
      // Arrange e Act
      const { root } = await openLoaded(`/investimentos/${ASSET_ID}`, {
        today: emptyProjection(),
        maturity: { ...emptyProjection('2027-06-01') },
      });

      // Assert
      expect(chart(root)).toBeNull();
      expect(chartRequests()).toHaveLength(0);
    });

    it('T-297 falha de uma leitura: "Não conseguimos carregar o gráfico." com "Tentar de novo", e os cartões e os depósitos continuam', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}`);

      // Act
      answerChart(chartRequests(), {}, [4]);
      await settle(harness);

      // Assert
      expect(text(chart(root)?.querySelector('rf-notice') ?? null)).toContain('Não conseguimos carregar o gráfico.');
      expect(buttonNamed(chart(root) ?? root, 'Tentar de novo')).toBeDefined();
      expect(chart(root)?.querySelector('svg[role="img"]')).toBeNull();
      expect(spoken(heroAmount(root))).toBe(money('1.587,71'));
      expect(spoken(maturityCard(root)?.querySelector('rf-amount'))).toBe(`cerca de ${money('1.673,40')}`);
      expect(rows(root)).toHaveLength(2);
    });

    it('T-297 "Tentar de novo" repete só a leitura que falhou e o gráfico aparece', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}`);
      answerChart(chartRequests(), {}, [4]);
      await settle(harness);

      // Act
      buttonNamed(chart(root) ?? root, 'Tentar de novo')?.click();
      await settle(harness);

      // Assert: uma leitura só, a da 5ª data
      httpMock.expectNone(ASSET_URL);
      const retried = chartRequests();
      expect(retried).toHaveLength(1);
      expect(retried[0].request.params.get('referenceDate')).toBe('2026-10-01');
      retried[0].flush(successEnvelope(exampleChartProjection('2026-10-01', 1040)));
      await settle(harness);
      expect(chart(root)?.querySelector('svg[role="img"]')).not.toBeNull();
    });

    it('T-297 erro na projeção do vencimento: o gráfico não aparece e o cartão do vencimento mostra o erro', async () => {
      // Arrange
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl(`/investimentos/${ASSET_ID}`);
      await settle(harness);
      assetRequest().flush(successEnvelope(exampleAsset()));
      projectionRequest(null).flush(successEnvelope(exampleAssetProjectionWithTwoDeposits()));
      await settle(harness);

      // Act
      projectionRequest('2027-06-01').flush(errorEnvelope(400, 'Sem cotação.'), {
        status: 400,
        statusText: 'Bad Request',
      });
      await settle(harness);

      // Assert
      const root = harness.routeNativeElement as HTMLElement;
      expect(chart(root)).toBeNull();
      expect(maturityCard(root)?.querySelector('rf-notice')).not.toBeNull();
      expect(chartRequests()).toHaveLength(0);
    });

    it('T-298 trocar a data não refaz nenhuma leitura do gráfico: só o marcador de hoje muda', async () => {
      // Arrange
      const { harness, root } = await openLoaded(`/investimentos/${ASSET_ID}`);
      answerChart(chartRequests());
      await settle(harness);
      const rowsBefore = chartRows(root).length;

      // Act
      submitDate(dateInput(root), '2026-10-30');
      await settle(harness);

      // Assert
      httpMock.expectNone(
        (req) =>
          req.url === PROJECTION_URL &&
          req.params.has('referenceDate') &&
          !['2026-10-30', '2027-06-01'].includes(req.params.get('referenceDate') ?? ''),
      );
      projectionRequest('2026-10-30').flush(
        successEnvelope({ ...exampleAssetProjectionWithTwoDeposits(), referenceDate: '2026-10-30' }),
      );
      await settle(harness);
      expect(chartRequests()).toHaveLength(0);
      expect(text(chart(root)?.querySelector('.rf-detail-projection-chart__today-label') ?? null)).toBe(
        `em 30/10/2026 ${money('1.587,71')}`,
      );
      expect(chartRows(root)).toHaveLength(rowsBefore);
    });
  });
});
