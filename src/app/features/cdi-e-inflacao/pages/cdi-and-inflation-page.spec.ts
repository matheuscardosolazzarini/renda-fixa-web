import { LiveAnnouncer } from '@angular/cdk/a11y';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { errorEnvelope, successEnvelope } from '../../../core/http/testing/envelopes';
import { TODAY } from '../../../core/time/today-in-sao-paulo';
import type { IndexKind } from '../data/index.models';
import {
  CDI_WITHOUT_QUOTES_MESSAGE,
  exampleCdiAccumulation,
  exampleCdiAccumulationThisYear,
  exampleCdiMonthly,
  exampleCdiMonthlyThisYear,
  exampleCdiMonthlyWithoutQuotes,
  exampleIpcaAccumulation,
  exampleIpcaAccumulationThisYear,
  exampleIpcaMonthly,
  exampleIpcaMonthlyThisYear,
} from '../data/testing/index-fixtures';
import { CdiAndInflationPage } from './cdi-and-inflation-page';

const PAGE_URL = '/cdi-e-inflacao';
const TODAY_VALUE = '2026-12-15';
const BAD_REQUEST = { status: 400, statusText: 'Bad Request' };
const SERVER_ERROR = { status: 500, statusText: 'Internal Server Error' };

type Route = 'monthly' | 'accumulated';

describe('CdiAndInflationPage', () => {
  let httpMock: HttpTestingController;
  let router: Router;
  let today: string;
  let announce: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    today = TODAY_VALUE;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'cdi-e-inflacao', component: CdiAndInflationPage }], withComponentInputBinding()),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
        { provide: TODAY, useValue: () => today },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    announce = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce').mockResolvedValue(undefined);
  });

  afterEach(() => {
    httpMock.match(() => true);
    httpMock.verify();
  });

  /** Normaliza só espaço de quebra de linha. */
  function text(element: Element | null | undefined): string {
    return (element?.textContent ?? '').replace(/[ \t\r\n]+/g, ' ').trim();
  }

  /**
   * Deixa a tela reagir: roda os efeitos, espera a resposta ser entregue e desenha de novo. Não usa `whenStable()`: ele
   * espera os pedidos em aberto, que o teste ainda vai responder.
   */
  async function settle(harness: RouterTestingHarness): Promise<void> {
    harness.detectChanges();
    await new Promise((resolve) => {
      setTimeout(resolve);
    });
    harness.detectChanges();
  }

  async function open(url: string = PAGE_URL): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await settle(harness);
    return { harness, root: harness.routeNativeElement as HTMLElement };
  }

  function request(kind: IndexKind, route: Route, from: string, to: string): TestRequest {
    return httpMock.expectOne(
      (req) =>
        req.url === `/api/Indexes/${kind}/${route}` && req.params.get('from') === from && req.params.get('to') === to,
    );
  }

  /** Respostas reais do período "12 meses" (de 15/12/2025 a 15/12/2026) dos quatro pedidos. */
  async function flushTwelveMonths(harness: RouterTestingHarness): Promise<void> {
    request('Cdi', 'monthly', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleCdiMonthly()));
    request('Cdi', 'accumulated', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleCdiAccumulation()));
    request('Ipca', 'monthly', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleIpcaMonthly()));
    request('Ipca', 'accumulated', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleIpcaAccumulation()));
    await settle(harness);
  }

  async function openLoaded(): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const opened = await open();
    await flushTwelveMonths(opened.harness);
    return opened;
  }

  function cards(root: HTMLElement): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>('rf-index-card'));
  }

  function chartSections(root: HTMLElement): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>('rf-index-chart'));
  }

  function buttonNamed(scope: ParentNode, name: string): HTMLButtonElement | undefined {
    return Array.from(scope.querySelectorAll<HTMLButtonElement>('button')).find((button) => text(button) === name);
  }

  function radioNamed(root: HTMLElement, name: string): HTMLInputElement {
    const label = Array.from(root.querySelectorAll<HTMLLabelElement>('label')).find((item) => text(item) === name);
    const radio = label?.control;
    if (!(radio instanceof HTMLInputElement)) {
      throw new Error(`A opção "${name}" não existe.`);
    }
    return radio;
  }

  function dateInput(root: HTMLElement, label: string): HTMLInputElement {
    const item = Array.from(root.querySelectorAll<HTMLLabelElement>('label')).find((entry) => text(entry) === label);
    const input = item?.control;
    if (!(input instanceof HTMLInputElement)) {
      throw new Error(`O campo "${label}" não existe.`);
    }
    return input;
  }

  function type(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function toggleDates(root: HTMLElement): HTMLButtonElement {
    const button = buttonNamed(root, 'Escolher datas');
    if (!button) {
      throw new Error('O botão "Escolher datas" não existe.');
    }
    return button;
  }

  async function pickDates(harness: RouterTestingHarness, root: HTMLElement, from: string, to: string): Promise<void> {
    if (toggleDates(root).getAttribute('aria-expanded') !== 'true') {
      toggleDates(root).click();
      await settle(harness);
    }
    type(dateInput(root, 'De'), from);
    type(dateInput(root, 'Até'), to);
    await settle(harness);
    buttonNamed(root, 'Ver o período')?.click();
    await settle(harness);
  }

  describe('o cabeçalho e a primeira leitura', () => {
    it('mostra o título, a frase do artboard e o esqueleto de cada cartão e de cada gráfico enquanto lê', async () => {
      // Arrange e Act
      const { root } = await open();

      // Assert
      expect(text(root.querySelector('h1'))).toBe('CDI e inflação');
      expect(text(root.querySelector('.rf-cdi-page__intro'))).toBe(
        'Os dois números que mais mexem com a renda fixa. Os valores vêm do Banco Central e do IBGE e são atualizados sozinhos.',
      );
      expect(cards(root).map((card) => card.querySelectorAll('rf-skeleton').length > 0)).toEqual([true, true]);
      expect(chartSections(root).map((chart) => chart.querySelectorAll('rf-skeleton').length > 0)).toEqual([
        true,
        true,
      ]);
      expect(cards(root).every((card) => card.getAttribute('aria-busy') === 'true')).toBe(true);
      expect(text(root)).toContain('Carregando o CDI');
      expect(text(root)).toContain('Carregando a inflação');
    });
  });

  describe('os cartões com dados (T-284)', () => {
    it('T-284 mostra os acumulados da API com duas casas, no mesmo lugar para o CDI e a inflação', async () => {
      // Arrange e Act
      const { root } = await openLoaded();

      // Assert
      const [cdi, inflation] = cards(root);
      expect(text(cdi.querySelector('.rf-index-card__label'))).toBe('O CDI rendeu');
      expect(text(cdi.querySelector('.rf-index-card__number'))).toBe('14,10%');
      expect(text(inflation.querySelector('.rf-index-card__label'))).toBe('A inflação foi de');
      expect(text(inflation.querySelector('.rf-index-card__number'))).toBe('4,82%');
      expect(cards(root).every((card) => card.getAttribute('aria-busy') === 'false')).toBe(true);
    });

    it('T-284 diz o período que a API usou: datas no CDI e meses por extenso na inflação', async () => {
      // Arrange e Act
      const { root } = await openLoaded();

      // Assert
      const [cdi, inflation] = cards(root);
      expect(text(cdi.querySelector('.rf-index-card__period'))).toBe('De 15/12/2025 a 15/12/2026.');
      expect(text(inflation.querySelector('.rf-index-card__period'))).toBe('De dezembro de 2025 a novembro de 2026.');
      expect(text(root)).not.toContain('Nos últimos 12 meses');
    });

    it('T-284 diz o que o número quer dizer, e a inflação negativa diz "caíram"', async () => {
      // Arrange e Act
      const { harness, root } = await open();
      request('Cdi', 'monthly', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleCdiMonthly()));
      request('Cdi', 'accumulated', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleCdiAccumulation()));
      request('Ipca', 'monthly', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleIpcaMonthly()));
      request('Ipca', 'accumulated', '2025-12-15', '2026-12-15').flush(
        successEnvelope({ ...exampleIpcaAccumulation(), accumulatedPercentage: -0.32 }),
      );
      await settle(harness);

      // Assert
      const [cdi, inflation] = cards(root);
      expect(text(cdi.querySelector('.rf-index-card__meaning'))).toBe(
        'Um investimento de 100% do CDI aplicado no início e resgatado no fim do período rendeu isso, antes do imposto.',
      );
      expect(text(inflation.querySelector('.rf-index-card__number'))).toBe('-0,32%');
      expect(text(inflation.querySelector('.rf-index-card__meaning'))).toBe('É quanto, em média, os preços caíram.');
    });

    it('T-284 explica o CDI e o IPCA em "O que é…?", fechados e com os textos da spec', async () => {
      // Arrange e Act
      const { root } = await openLoaded();

      // Assert
      const [cdi, inflation] = cards(root);
      const cdiDetails = cdi.querySelector('details');
      const inflationDetails = inflation.querySelector('details');
      expect(text(cdiDetails?.querySelector('summary'))).toBe('O que é o CDI?');
      expect(cdiDetails?.open).toBe(false);
      expect(text(cdiDetails)).toContain(
        'É a taxa que os bancos usam para emprestar dinheiro entre si por um dia. Quase toda a renda fixa é comparada a ela: "110% do CDI" quer dizer que o investimento rende 1,1 vez essa taxa.',
      );
      expect(text(inflationDetails?.querySelector('summary'))).toBe('O que é o IPCA?');
      expect(text(inflationDetails)).toContain(
        'É o índice oficial de inflação do Brasil. Os investimentos de inflação mais uma taxa (o IPCA+ do extrato) pagam a inflação do período mais uma taxa fixa, por isso protegem o poder de compra. A inflação é medida por mês inteiro, e o IBGE divulga cada mês no mês seguinte: por isso o período vai do primeiro ao último mês já divulgado.',
      );
    });
  });

  describe('o corte do período (T-285, CA-22)', () => {
    it('T-285 inflação cortada diz o mês mais recente; o CDI sem corte não diz nada', async () => {
      // Arrange e Act
      const { root } = await openLoaded();

      // Assert
      const [cdi, inflation] = cards(root);
      expect(text(inflation.querySelector('.rf-index-card__cut'))).toBe(
        'A inflação mais recente divulgada pelo IBGE é a de novembro de 2026.',
      );
      expect(cdi.querySelector('.rf-index-card__cut')).toBeNull();
    });

    it('T-285 CDI cortado, com datas escolhidas, diz até que dia não há tudo publicado e ganha destaque', async () => {
      // Arrange
      const { harness, root } = await open('/cdi-e-inflacao?de=2026-11-01&ate=2026-12-31');

      // Act
      request('Cdi', 'monthly', '2026-11-01', '2026-12-31').flush(
        successEnvelope({ ...exampleCdiMonthly(), from: '2026-11-01', to: '2026-12-31' }),
      );
      request('Cdi', 'accumulated', '2026-11-01', '2026-12-31').flush(
        successEnvelope({ ...exampleCdiAccumulation(), from: '2026-11-01', to: '2026-12-31' }),
      );
      request('Ipca', 'monthly', '2026-11-01', '2026-12-31').flush(
        successEnvelope({ ...exampleIpcaMonthly(), from: '2026-11-01', to: '2026-12-31' }),
      );
      request('Ipca', 'accumulated', '2026-11-01', '2026-12-31').flush(
        successEnvelope({ ...exampleIpcaAccumulation(), from: '2026-11-01', to: '2026-12-31' }),
      );
      await settle(harness);

      // Assert
      const [cdi, inflation] = cards(root);
      expect(text(cdi.querySelector('.rf-index-card__cut'))).toBe(
        'O Banco Central ainda não publicou o CDI de todos os dias até 31/12/2026.',
      );
      expect(cdi.querySelector('.rf-index-card__cut--chosen')).not.toBeNull();
      expect(inflation.querySelector('.rf-index-card__cut--chosen')).toBeNull();
      expect(text(cdi.querySelector('.rf-index-card__period'))).toBe('De 01/11/2026 a 15/12/2026.');
    });

    it('T-285 com um atalho (12 meses) a frase do CDI é a mesma e fica no tom discreto, sem destaque', async () => {
      // Arrange: o atalho "12 meses", com a API cortando o CDI em 15/12
      const shortcut = await open();
      request('Cdi', 'monthly', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleCdiMonthly()));
      request('Cdi', 'accumulated', '2025-12-15', '2026-12-15').flush(
        successEnvelope({ ...exampleCdiAccumulation(), to: '2026-12-31' }),
      );
      request('Ipca', 'monthly', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleIpcaMonthly()));
      request('Ipca', 'accumulated', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleIpcaAccumulation()));
      await settle(shortcut.harness);

      // Assert: com atalho, sem a marca de destaque (nem no CDI nem na inflação)
      const [shortcutCdi, shortcutInflation] = cards(shortcut.root);
      expect(text(shortcutCdi.querySelector('.rf-index-card__cut'))).toBe(
        'O Banco Central ainda não publicou o CDI de todos os dias até 31/12/2026.',
      );
      expect(shortcutCdi.querySelector('.rf-index-card__cut--chosen')).toBeNull();
      expect(shortcutInflation.querySelector('.rf-index-card__cut--chosen')).toBeNull();
    });

    it('T-285 sem corte nenhum dos dois indicadores traz a frase', async () => {
      // Arrange
      const { harness, root } = await open();

      // Act
      request('Cdi', 'monthly', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleCdiMonthly()));
      request('Cdi', 'accumulated', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleCdiAccumulation()));
      request('Ipca', 'monthly', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleIpcaMonthly()));
      request('Ipca', 'accumulated', '2025-12-15', '2026-12-15').flush(
        successEnvelope({ ...exampleIpcaAccumulation(), effectiveTo: '2026-12-15' }),
      );
      await settle(harness);

      // Assert
      expect(root.querySelectorAll('.rf-index-card__cut')).toHaveLength(0);
    });
  });

  describe('período sem cotação (T-286, CA-23)', () => {
    async function openWithoutQuotes(url: string): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
      const opened = await open(url);
      for (const kind of ['Cdi', 'Ipca'] as const) {
        request(kind, 'monthly', '2026-12-20', '2026-12-30').flush(
          successEnvelope({ ...exampleCdiMonthlyWithoutQuotes(), indexType: kind }),
        );
        request(kind, 'accumulated', '2026-12-20', '2026-12-30').flush(
          errorEnvelope(400, CDI_WITHOUT_QUOTES_MESSAGE),
          BAD_REQUEST,
        );
      }
      await settle(opened.harness);
      return opened;
    }

    it('T-286 o cartão mostra o ícone da marca, a frase do indicador e "Ver os últimos 12 meses", sem o erro do acumulado', async () => {
      // Arrange e Act
      const { root } = await openWithoutQuotes('/cdi-e-inflacao?de=2026-12-20&ate=2026-12-30');

      // Assert
      const [cdi, inflation] = cards(root);
      expect(text(cdi.querySelector('.rf-index-card__empty'))).toContain(
        'Não há CDI publicado neste período. O CDI só existe em dias úteis e sai no dia útil seguinte.',
      );
      expect(text(inflation.querySelector('.rf-index-card__empty'))).toContain(
        'A inflação deste período ainda não saiu. O IBGE divulga a de cada mês no mês seguinte.',
      );
      expect(cdi.querySelector('svg.rf-index-card__mark')).not.toBeNull();
      expect(buttonNamed(cdi, 'Ver os últimos 12 meses')).toBeDefined();
      expect(buttonNamed(inflation, 'Ver os últimos 12 meses')).toBeDefined();
      expect(cdi.querySelector('[role="alert"]')).toBeNull();
      expect(text(root)).not.toContain(CDI_WITHOUT_QUOTES_MESSAGE);
      expect(cdi.querySelector('.rf-index-card__number')).toBeNull();
    });

    it('T-286 no lugar do gráfico só "Sem barras para este período.", sem SVG, tabela nem botão', async () => {
      // Arrange e Act
      const { root } = await openWithoutQuotes('/cdi-e-inflacao?de=2026-12-20&ate=2026-12-30');

      // Assert
      for (const chart of chartSections(root)) {
        expect(text(chart.querySelector('p'))).toBe('Sem barras para este período.');
        expect(chart.querySelector('svg')).toBeNull();
        expect(chart.querySelector('table')).toBeNull();
        expect(chart.querySelector('button')).toBeNull();
        expect(chart.querySelector('rf-monthly-bars')).toBeNull();
      }
    });

    it('T-286 "Ver os últimos 12 meses" volta ao período padrão e tira os parâmetros da URL', async () => {
      // Arrange
      const { harness, root } = await openWithoutQuotes('/cdi-e-inflacao?de=2026-12-20&ate=2026-12-30');

      // Act
      buttonNamed(cards(root)[0], 'Ver os últimos 12 meses')?.click();
      await settle(harness);

      // Assert
      expect(router.url).toBe(PAGE_URL);
      request('Cdi', 'monthly', '2025-12-15', '2026-12-15');
      expect(document.activeElement).toBe(radioNamed(root, '12 meses'));
    });

    it('T-286 no período padrão o botão "Ver os últimos 12 meses" não aparece', async () => {
      // Arrange
      const { harness, root } = await open();

      // Act
      for (const kind of ['Cdi', 'Ipca'] as const) {
        request(kind, 'monthly', '2025-12-15', '2026-12-15').flush(
          successEnvelope({ ...exampleCdiMonthlyWithoutQuotes(), indexType: kind, months: [] }),
        );
        request(kind, 'accumulated', '2025-12-15', '2026-12-15').flush(
          errorEnvelope(400, CDI_WITHOUT_QUOTES_MESSAGE),
          BAD_REQUEST,
        );
      }
      await settle(harness);

      // Assert
      expect(text(cards(root)[0].querySelector('.rf-index-card__empty'))).toContain('Não há CDI publicado');
      expect(buttonNamed(root, 'Ver os últimos 12 meses')).toBeUndefined();
    });

    it('T-286 "Este ano" em 1º de janeiro não chama a API e mostra o estado vazio dos dois', async () => {
      // Arrange
      today = '2026-01-01';

      // Act
      const { root } = await open('/cdi-e-inflacao?periodo=este-ano');

      // Assert
      httpMock.expectNone(() => true);
      expect(cards(root).map((card) => card.querySelectorAll('.rf-index-card__empty').length)).toEqual([1, 1]);
      expect(buttonNamed(cards(root)[0], 'Ver os últimos 12 meses')).toBeDefined();
      expect(chartSections(root).map((chart) => text(chart.querySelector('p')))).toEqual([
        'Sem barras para este período.',
        'Sem barras para este período.',
      ]);
    });
  });

  describe('erro 400 (T-287)', () => {
    const API_MESSAGE = 'O período pedido está fora do que a API publica.';

    async function openWithBadRequest(): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
      const opened = await open('/cdi-e-inflacao?de=2019-06-01&ate=2020-06-01');
      for (const kind of ['Cdi', 'Ipca'] as const) {
        request(kind, 'monthly', '2019-06-01', '2020-06-01').flush(errorEnvelope(400, API_MESSAGE), BAD_REQUEST);
        request(kind, 'accumulated', '2019-06-01', '2020-06-01').flush(errorEnvelope(400, API_MESSAGE), BAD_REQUEST);
      }
      await settle(opened.harness);
      return opened;
    }

    it('T-287 mostra a mensagem da API e as ações "Escolher outras datas" e "Ver os últimos 12 meses", sem "Tentar de novo"', async () => {
      // Arrange e Act
      const { root } = await openWithBadRequest();

      // Assert
      const [cdi] = cards(root);
      expect(text(cdi.querySelector('[role="alert"]'))).toContain(API_MESSAGE);
      expect(buttonNamed(cdi, 'Escolher outras datas')).toBeDefined();
      expect(buttonNamed(cdi, 'Ver os últimos 12 meses')).toBeDefined();
      expect(buttonNamed(root, 'Tentar de novo')).toBeUndefined();
    });

    it('T-287 "Escolher outras datas" abre o formulário com o foco no "De"', async () => {
      // Arrange
      const { harness, root } = await openWithBadRequest();

      // Act
      buttonNamed(cards(root)[0], 'Escolher outras datas')?.click();
      await settle(harness);

      // Assert
      expect(toggleDates(root).getAttribute('aria-expanded')).toBe('true');
      expect(document.activeElement).toBe(dateInput(root, 'De'));
    });

    it('QA-W5-B07 uma mensagem de 400 só com espaços mostra o texto genérico, nunca um alerta vazio', async () => {
      // Arrange
      const opened = await open('/cdi-e-inflacao?de=2019-06-01&ate=2020-06-01');
      for (const kind of ['Cdi', 'Ipca'] as const) {
        request(kind, 'monthly', '2019-06-01', '2020-06-01').flush(errorEnvelope(400, '   '), BAD_REQUEST);
        request(kind, 'accumulated', '2019-06-01', '2020-06-01').flush(errorEnvelope(400, '   '), BAD_REQUEST);
      }

      // Act
      await settle(opened.harness);

      // Assert
      const alerts = Array.from(opened.root.querySelectorAll('[role="alert"]')).map((alert) => text(alert));
      expect(alerts).toEqual([
        'Ocorreu um erro inesperado. Tente de novo.',
        'Ocorreu um erro inesperado. Tente de novo.',
      ]);
    });

    it('T-287 na seção do gráfico só "Sem barras para este período." (o período é que não vale, não houve falha), sem role="alert" e sem botão', async () => {
      // Arrange e Act
      const { root } = await openWithBadRequest();

      // Assert
      for (const chart of chartSections(root)) {
        expect(text(chart.querySelector('p'))).toBe('Sem barras para este período.');
        expect(chart.querySelector('[role="alert"]')).toBeNull();
        expect(chart.querySelector('button')).toBeNull();
      }
    });
  });

  describe('sem resposta e erro 500 (T-288)', () => {
    it('T-288 sem resposta só no CDI: o texto dele, com "Tentar de novo" que repete só as leituras do CDI', async () => {
      // Arrange
      const { harness, root } = await open();
      request('Cdi', 'monthly', '2025-12-15', '2026-12-15').error(new ProgressEvent('error'));
      request('Cdi', 'accumulated', '2025-12-15', '2026-12-15').error(new ProgressEvent('error'));
      request('Ipca', 'monthly', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleIpcaMonthly()));
      request('Ipca', 'accumulated', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleIpcaAccumulation()));
      await settle(harness);

      // Act
      const [cdi] = cards(root);
      const alertText = text(cdi.querySelector('[role="alert"]'));
      buttonNamed(cdi, 'Tentar de novo')?.click();
      await settle(harness);

      // Assert
      expect(alertText).toBe('Não conseguimos carregar o CDI agora. Tente de novo em alguns instantes.');
      request('Cdi', 'monthly', '2025-12-15', '2026-12-15');
      request('Cdi', 'accumulated', '2025-12-15', '2026-12-15');
      httpMock.expectNone((req) => req.url.includes('/Ipca/'));
      expect(document.activeElement).toBe(cdi.querySelector('.rf-index-card__label'));
    });

    it('T-288 sem resposta só na inflação: o texto dela', async () => {
      // Arrange
      const { harness, root } = await open();
      request('Cdi', 'monthly', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleCdiMonthly()));
      request('Cdi', 'accumulated', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleCdiAccumulation()));
      request('Ipca', 'monthly', '2025-12-15', '2026-12-15').error(new ProgressEvent('error'));
      request('Ipca', 'accumulated', '2025-12-15', '2026-12-15').error(new ProgressEvent('error'));

      // Act
      await settle(harness);

      // Assert
      expect(text(cards(root)[1].querySelector('[role="alert"]'))).toBe(
        'Não conseguimos carregar a inflação agora. Tente de novo em alguns instantes.',
      );
    });

    it('T-288 sem resposta nos dois: um aviso só no alto, com "Tentar de novo" que repete as quatro leituras', async () => {
      // Arrange
      const { harness, root } = await open();
      for (const kind of ['Cdi', 'Ipca'] as const) {
        request(kind, 'monthly', '2025-12-15', '2026-12-15').error(new ProgressEvent('error'));
        request(kind, 'accumulated', '2025-12-15', '2026-12-15').error(new ProgressEvent('error'));
      }
      await settle(harness);

      // Act
      const alerts = Array.from(root.querySelectorAll('[role="alert"]'));
      const retries = Array.from(root.querySelectorAll('button')).filter((button) => text(button) === 'Tentar de novo');
      retries[0].click();
      await settle(harness);

      // Assert
      expect(alerts).toHaveLength(1);
      expect(text(alerts[0])).toBe(
        'Não conseguimos carregar o CDI e a inflação agora. Tente de novo em alguns instantes.',
      );
      expect(retries).toHaveLength(1);
      expect(document.activeElement).toBe(root.querySelector('h1'));
      for (const kind of ['Cdi', 'Ipca'] as const) {
        request(kind, 'monthly', '2025-12-15', '2026-12-15');
        request(kind, 'accumulated', '2025-12-15', '2026-12-15');
      }
    });

    it('T-288 nos dois sem resposta os gráficos dizem só "Não conseguimos carregar o gráfico.", sem alerta', async () => {
      // Arrange
      const { harness, root } = await open();
      for (const kind of ['Cdi', 'Ipca'] as const) {
        request(kind, 'monthly', '2025-12-15', '2026-12-15').error(new ProgressEvent('error'));
        request(kind, 'accumulated', '2025-12-15', '2026-12-15').error(new ProgressEvent('error'));
      }

      // Act
      await settle(harness);

      // Assert
      expect(chartSections(root).map((chart) => text(chart.querySelector('p')))).toEqual([
        'Não conseguimos carregar o gráfico.',
        'Não conseguimos carregar o gráfico.',
      ]);
      expect(chartSections(root).every((chart) => chart.querySelector('[role="alert"]') === null)).toBe(true);
    });

    it('T-288 erro 500: a mensagem genérica, com "Tentar de novo"', async () => {
      // Arrange
      const { harness, root } = await open();
      request('Cdi', 'monthly', '2025-12-15', '2026-12-15').flush(errorEnvelope(500, 'falha'), SERVER_ERROR);
      request('Cdi', 'accumulated', '2025-12-15', '2026-12-15').flush(errorEnvelope(500, 'falha'), SERVER_ERROR);
      request('Ipca', 'monthly', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleIpcaMonthly()));
      request('Ipca', 'accumulated', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleIpcaAccumulation()));

      // Act
      await settle(harness);

      // Assert
      const [cdi] = cards(root);
      expect(text(cdi.querySelector('[role="alert"]'))).toBe('Ocorreu um erro inesperado. Tente de novo.');
      expect(buttonNamed(cdi, 'Tentar de novo')).toBeDefined();
      expect(buttonNamed(cdi, 'Escolher outras datas')).toBeUndefined();
    });
  });

  describe('um indicador não afeta o outro (T-289)', () => {
    it('T-289 o CDI em erro deixa a inflação com número e gráfico, e o gráfico do CDI sem barras', async () => {
      // Arrange
      const { harness, root } = await open();
      request('Cdi', 'monthly', '2025-12-15', '2026-12-15').flush(errorEnvelope(500, 'falha'), SERVER_ERROR);
      request('Cdi', 'accumulated', '2025-12-15', '2026-12-15').flush(errorEnvelope(500, 'falha'), SERVER_ERROR);
      request('Ipca', 'monthly', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleIpcaMonthly()));
      request('Ipca', 'accumulated', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleIpcaAccumulation()));

      // Act
      await settle(harness);

      // Assert
      const [cdi, inflation] = cards(root);
      expect(cdi.querySelector('.rf-index-card__number')).toBeNull();
      expect(text(inflation.querySelector('.rf-index-card__number'))).toBe('4,82%');
      const [cdiChart, inflationChart] = chartSections(root);
      expect(text(cdiChart.querySelector('p'))).toBe('Não conseguimos carregar o gráfico.');
      expect(inflationChart.querySelector('rf-monthly-bars')).not.toBeNull();
    });

    it('T-289 a inflação vazia deixa o CDI com dados', async () => {
      // Arrange
      const { harness, root } = await open();
      request('Cdi', 'monthly', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleCdiMonthly()));
      request('Cdi', 'accumulated', '2025-12-15', '2026-12-15').flush(successEnvelope(exampleCdiAccumulation()));
      request('Ipca', 'monthly', '2025-12-15', '2026-12-15').flush(
        successEnvelope({ ...exampleIpcaMonthly(), months: [], effectiveTo: null }),
      );
      request('Ipca', 'accumulated', '2025-12-15', '2026-12-15').flush(errorEnvelope(400, 'sem cotação'), BAD_REQUEST);

      // Act
      await settle(harness);

      // Assert
      const [cdi, inflation] = cards(root);
      expect(text(cdi.querySelector('.rf-index-card__number'))).toBe('14,10%');
      expect(inflation.querySelector('.rf-index-card__empty')).not.toBeNull();
      expect(chartSections(root)[0].querySelector('rf-monthly-bars')).not.toBeNull();
      expect(text(chartSections(root)[1].querySelector('p'))).toBe('Sem barras para este período.');
    });
  });

  describe('o período (T-290)', () => {
    it('T-290 "12 meses" vem ligada sem query, e "Este ano" e "Escolher datas" ficam desligados', async () => {
      // Arrange e Act
      const { root } = await openLoaded();

      // Assert
      expect(radioNamed(root, '12 meses').checked).toBe(true);
      expect(radioNamed(root, 'Este ano').checked).toBe(false);
      expect(toggleDates(root).getAttribute('aria-expanded')).toBe('false');
      expect(toggleDates(root).closest('fieldset')).toBeNull();
    });

    it('T-290 o atalho "Este ano" troca a URL, anuncia o período pedido e o foco fica nele', async () => {
      // Arrange
      const { harness, root } = await openLoaded();
      const thisYear = radioNamed(root, 'Este ano');
      thisYear.focus();

      // Act
      thisYear.click();
      await settle(harness);

      // Assert
      expect(router.url).toBe('/cdi-e-inflacao?periodo=este-ano');
      request('Cdi', 'monthly', '2026-01-01', '2026-12-15');
      expect(announce).toHaveBeenCalledWith('Valores de 01/01/2026 a 15/12/2026.', 'polite');
      expect(document.activeElement).toBe(thisYear);
      expect(thisYear.checked).toBe(true);
    });

    it('T-290 na troca, o par anterior fica na tela com aria-busy até o novo chegar (CA-21)', async () => {
      // Arrange
      const { harness, root } = await openLoaded();

      // Act
      radioNamed(root, 'Este ano').click();
      await settle(harness);
      const during = {
        number: text(cards(root)[0].querySelector('.rf-index-card__number')),
        busy: cards(root).map((card) => card.getAttribute('aria-busy')),
      };
      request('Cdi', 'monthly', '2026-01-01', '2026-12-15').flush(successEnvelope(exampleCdiMonthlyThisYear()));
      request('Cdi', 'accumulated', '2026-01-01', '2026-12-15').flush(
        successEnvelope(exampleCdiAccumulationThisYear()),
      );
      request('Ipca', 'monthly', '2026-01-01', '2026-12-15').flush(successEnvelope(exampleIpcaMonthlyThisYear()));
      request('Ipca', 'accumulated', '2026-01-01', '2026-12-15').flush(
        successEnvelope(exampleIpcaAccumulationThisYear()),
      );
      await settle(harness);

      // Assert
      expect(during).toEqual({ number: '14,10%', busy: ['true', 'true'] });
      expect(text(cards(root)[0].querySelector('.rf-index-card__number'))).toBe('13,35%');
      expect(text(cards(root)[1].querySelector('.rf-index-card__number'))).toBe('4,47%');
      expect(cards(root).map((card) => card.getAttribute('aria-busy'))).toEqual(['false', 'false']);
    });

    it('T-290 a URL com "Este ano" abre com ele ligado', async () => {
      // Arrange e Act
      const { root } = await open('/cdi-e-inflacao?periodo=este-ano');

      // Assert
      expect(radioNamed(root, '12 meses').checked).toBe(false);
      expect(radioNamed(root, 'Este ano').checked).toBe(true);
      request('Cdi', 'monthly', '2026-01-01', '2026-12-15');
    });

    it('T-290 a URL com datas abre sem nenhum atalho ligado e com o formulário preenchido ao abrir', async () => {
      // Arrange
      const { harness, root } = await open('/cdi-e-inflacao?de=2026-11-01&ate=2026-12-10');

      // Act
      toggleDates(root).click();
      await settle(harness);

      // Assert
      expect(radioNamed(root, '12 meses').checked).toBe(false);
      expect(radioNamed(root, 'Este ano').checked).toBe(false);
      expect(dateInput(root, 'De').value).toBe('2026-11-01');
      expect(dateInput(root, 'Até').value).toBe('2026-12-10');
      request('Cdi', 'monthly', '2026-11-01', '2026-12-10');
    });

    it('T-290 voltar para "12 meses" tira os parâmetros da URL', async () => {
      // Arrange
      const { harness, root } = await open('/cdi-e-inflacao?periodo=este-ano');

      // Act
      radioNamed(root, '12 meses').click();
      await settle(harness);

      // Assert
      expect(router.url).toBe(PAGE_URL);
      request('Cdi', 'monthly', '2025-12-15', '2026-12-15');
    });

    it('T-290 "Escolher datas" abre o formulário já preenchido com o período atual e com o máximo de hoje', async () => {
      // Arrange
      const { harness, root } = await openLoaded();

      // Act
      toggleDates(root).click();
      await settle(harness);

      // Assert
      expect(toggleDates(root).getAttribute('aria-expanded')).toBe('true');
      expect(dateInput(root, 'De').value).toBe('2025-12-15');
      expect(dateInput(root, 'Até').value).toBe('2026-12-15');
      expect(dateInput(root, 'De').max).toBe('2026-12-15');
      expect(dateInput(root, 'Até').max).toBe('2026-12-15');
      expect(buttonNamed(root, 'Ver o período')).toBeDefined();
    });

    it('T-290 "Ver o período" troca a URL, deixa o formulário aberto, nenhum atalho ligado, e anuncia o período', async () => {
      // Arrange
      const { harness, root } = await openLoaded();

      // Act
      await pickDates(harness, root, '2026-11-01', '2026-12-10');

      // Assert
      expect(router.url).toBe('/cdi-e-inflacao?de=2026-11-01&ate=2026-12-10');
      request('Cdi', 'monthly', '2026-11-01', '2026-12-10');
      expect(announce).toHaveBeenCalledWith('Valores de 01/11/2026 a 10/12/2026.', 'polite');
      expect(toggleDates(root).getAttribute('aria-expanded')).toBe('true');
      expect(dateInput(root, 'De').value).toBe('2026-11-01');
      expect(radioNamed(root, '12 meses').checked).toBe(false);
      expect(radioNamed(root, 'Este ano').checked).toBe(false);
    });

    it('T-290 depois de "Ver o período" o foco fica no botão usado', async () => {
      // Arrange
      const { harness, root } = await openLoaded();
      toggleDates(root).click();
      await settle(harness);
      const submit = buttonNamed(root, 'Ver o período');
      submit?.focus();

      // Act
      type(dateInput(root, 'De'), '2026-11-01');
      await settle(harness);
      submit?.click();
      await settle(harness);

      // Assert
      expect(document.activeElement).toBe(submit);
    });

    it('T-290 o formulário recusa campos vazios e mostra a mensagem em cada campo, sem chamar a API', async () => {
      // Arrange
      const { harness, root } = await openLoaded();
      toggleDates(root).click();
      await settle(harness);
      type(dateInput(root, 'De'), '');
      type(dateInput(root, 'Até'), '');
      await settle(harness);

      // Act
      buttonNamed(root, 'Ver o período')?.click();
      await settle(harness);

      // Assert
      const messages = Array.from(root.querySelectorAll('.rf-field__error')).map((item) => text(item));
      expect(messages).toEqual(['Escolha a data de início.', 'Escolha a data final.']);
      expect(router.url).toBe(PAGE_URL);
      expect(document.activeElement).toBe(dateInput(root, 'De'));
      httpMock.expectNone(() => true);
    });

    it('T-290 recusa "Até" igual ou antes de "De" e período de mais de 10 anos, com a mensagem no "Até"', async () => {
      // Arrange
      const { harness, root } = await openLoaded();
      toggleDates(root).click();
      await settle(harness);

      // Act
      type(dateInput(root, 'De'), '2026-11-01');
      type(dateInput(root, 'Até'), '2026-11-01');
      await settle(harness);
      buttonNamed(root, 'Ver o período')?.click();
      await settle(harness);
      const sameDay = Array.from(root.querySelectorAll('.rf-field__error')).map((item) => text(item));
      type(dateInput(root, 'De'), '2015-12-14');
      await settle(harness);
      type(dateInput(root, 'Até'), '2026-12-15');
      await settle(harness);
      const tooLong = Array.from(root.querySelectorAll('.rf-field__error')).map((item) => text(item));

      // Assert
      expect(sameDay).toEqual(['Escolha uma data depois de 01/11/2026.']);
      expect(tooLong).toEqual(['Escolha um período de até 10 anos.']);
      expect(router.url).toBe(PAGE_URL);
    });

    it('T-290 URL inválida volta ao padrão com replaceUrl e não chama a API com ela', async () => {
      // Arrange e Act
      const { harness, root } = await open('/cdi-e-inflacao?periodo=ontem');
      await settle(harness);

      // Assert
      expect(router.url).toBe(PAGE_URL);
      request('Cdi', 'monthly', '2025-12-15', '2026-12-15');
      expect(radioNamed(root, '12 meses').checked).toBe(true);
    });

    it('QA-W5-B05 URL com ?periodo e ?de/?ate lê só os 12 meses que valem, sem ler o período descartado', async () => {
      // Arrange e Act
      const { harness } = await open('/cdi-e-inflacao?periodo=este-ano&de=2026-03-02&ate=2026-09-30');
      await settle(harness);

      // Assert
      const reads = httpMock.match((req) => req.url.startsWith('/api/Indexes/'));
      const windows = new Set(
        reads.map((read) => `${read.request.params.get('from') ?? ''}|${read.request.params.get('to') ?? ''}`),
      );
      expect(router.url).toBe(PAGE_URL);
      expect(reads).toHaveLength(4);
      expect(windows).toEqual(new Set(['2025-12-15|2026-12-15']));
    });

    it('T-290 datas fora de ordem na URL voltam ao padrão', async () => {
      // Arrange e Act
      const { harness } = await open('/cdi-e-inflacao?de=2026-12-10&ate=2026-11-01');
      await settle(harness);

      // Assert
      expect(router.url).toBe(PAGE_URL);
      request('Ipca', 'accumulated', '2025-12-15', '2026-12-15');
    });
  });

  describe('as barras e a tabela (T-291, CA-21)', () => {
    it('T-291 o CDI tem uma barra e uma linha por mês da API, com os valores dos meses', async () => {
      // Arrange e Act
      const { root } = await openLoaded();

      // Assert
      const [cdiChart] = chartSections(root);
      expect(text(cdiChart.querySelector('h2'))).toBe('CDI mês a mês');
      expect(cdiChart.querySelectorAll('svg rect.rf-monthly-bars__bar')).toHaveLength(13);
      const rows = Array.from(cdiChart.querySelectorAll('tbody tr')).map((row) =>
        Array.from(row.querySelectorAll('td')).map((cell) => text(cell)),
      );
      expect(rows).toHaveLength(13);
      expect(rows[0]).toEqual(['dez/2025, a partir de 15/12/2025', '0,66%']);
      expect(rows[1]).toEqual(['jan/2026', '1,16%']);
      expect(rows[12]).toEqual(['dez/2026, até 15/12/2026', '0,51%']);
      expect(text(cdiChart.querySelector('caption'))).toBe('CDI mês a mês');
      expect(Array.from(cdiChart.querySelectorAll('thead th')).map((cell) => text(cell))).toEqual([
        'Mês',
        'CDI no mês',
      ]);
    });

    it('T-291 a inflação traz 12 meses, a deflação com o sinal e sem dizer parcial', async () => {
      // Arrange e Act
      const { root } = await openLoaded();

      // Assert
      const [, inflationChart] = chartSections(root);
      expect(text(inflationChart.querySelector('h2'))).toBe('Inflação mês a mês');
      expect(inflationChart.querySelectorAll('svg rect.rf-monthly-bars__bar')).toHaveLength(12);
      const rows = Array.from(inflationChart.querySelectorAll('tbody tr')).map((row) =>
        Array.from(row.querySelectorAll('td')).map((cell) => text(cell)),
      );
      expect(rows[0]).toEqual(['dez/2025', '0,33%']);
      expect(rows[8]).toEqual(['ago/2026', '-0,32%']);
      expect(rows[11]).toEqual(['nov/2026', '0,36%']);
      expect(text(inflationChart.querySelector('caption'))).toBe('Inflação mês a mês');
      expect(Array.from(inflationChart.querySelectorAll('thead th')).map((cell) => text(cell))).toEqual([
        'Mês',
        'Inflação no mês',
      ]);
    });
  });
});
