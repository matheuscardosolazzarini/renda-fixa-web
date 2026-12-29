import { Location } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { readDepositDraft } from '../../../core/deposits/deposit-draft';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { errorEnvelope, exampleAsset, successEnvelope } from '../../../core/http/testing/envelopes';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { InvestmentCreatePage } from './investment-create-page';

@Component({ template: '<h1>Destino</h1>' })
class DestinationPage {}

const ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';
const RATE_ERROR = 'A taxa pode ser no máximo 500% do CDI.';
const FULL_PORTFOLIO_ERROR = 'Sua carteira chegou ao limite de 1.000 depósitos e não aceita novos.';
const DEPOSIT_DATE_ERROR =
  'A data do depósito precisa estar entre a emissão (01/01/2026) e o vencimento (01/01/2027) do investimento.';
const NEUTRAL_ERROR = 'Confira e tente de novo.';

describe('InvestmentCreatePage', () => {
  let httpMock: HttpTestingController;
  let router: Router;
  let store: { summary: () => unknown; reload: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    store = { summary: () => ({ referenceDate: '2026-11-30' }), reload: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'investimentos/novo', component: InvestmentCreatePage },
          { path: 'investimentos/:id', component: DestinationPage },
          { path: 'depositos/novo', component: DestinationPage },
        ]),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
        {
          provide: PortfolioStore,
          useValue: { ...store, readingStarted: () => 0, remember: vi.fn(), forget: vi.fn() },
        },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function text(element: Element | null): string {
    return (element?.textContent ?? '').replace(/[ \t\r\n]+/g, ' ').trim();
  }

  function field(root: HTMLElement, label: string): HTMLInputElement {
    const input = Array.from(root.querySelectorAll<HTMLInputElement>('input')).find(
      (candidate) =>
        candidate.getAttribute('aria-label') === label ||
        Array.from(candidate.labels ?? []).some((candidateLabel) => candidateLabel.textContent.trim() === label),
    );
    if (!input) throw new Error(`Campo não encontrado: ${label}`);
    return input;
  }

  async function fillValidForm(harness: RouterTestingHarness, root: HTMLElement): Promise<void> {
    const setField = (label: string, value: string): void => {
      const input = field(root, label);
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const choose = (label: string): void => {
      const option = Array.from(root.querySelectorAll<HTMLLabelElement>('rf-choice label')).find(
        (candidate) => text(candidate) === label,
      );
      if (!option) throw new Error(`Opção não encontrada: ${label}`);
      option.click();
    };

    choose('CDB');
    choose('Uma porcentagem do CDI');
    await settle(harness);

    setField('Como você quer chamar este investimento', 'Reserva');
    setField('Banco ou emissor', 'Banco XYZ');
    setField('Quanto do CDI, em % do CDI', '110');
    setField('Data da emissão', '2026-01-01');
    setField('Data do vencimento', '2027-01-01');
    setField('Valor, em reais', '8.000,00');
    setField('Data do depósito', '2026-11-30');
  }

  async function settle(harness: RouterTestingHarness): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
      harness.fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve));
    }
  }

  async function open(): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/investimentos/novo');
    await settle(harness);
    return { harness, root: harness.routeNativeElement as HTMLElement };
  }

  it('T-206 mostra o 400 da taxa no campo, mantém os dados e foca a taxa', async () => {
    // Arrange
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);
    const request = httpMock.expectOne('/api/Assets');

    // Act
    request.flush(errorEnvelope(400, RATE_ERROR, ['rate']), { status: 400, statusText: 'Bad Request' });
    await settle(harness);

    // Assert
    expect(text(root.querySelector('[role="alert"]'))).toBe('');
    expect(field(root, 'Quanto do CDI, em % do CDI').getAttribute('aria-invalid')).toBe('true');
    expect(text(root.querySelector('.rf-field__error'))).toBe(RATE_ERROR);
    expect(field(root, 'Como você quer chamar este investimento').value).toBe('Reserva');
    expect(document.activeElement).toBe(field(root, 'Quanto do CDI, em % do CDI'));
  });

  async function refuseCreation(fields: readonly string[]): Promise<HTMLElement> {
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);
    httpMock
      .expectOne('/api/Assets')
      .flush(errorEnvelope(400, NEUTRAL_ERROR, fields), { status: 400, statusText: 'Bad Request' });
    await settle(harness);
    return root;
  }

  function shownErrors(root: HTMLElement): string[] {
    return Array.from(root.querySelectorAll('.rf-field__error, .rf-choice__error')).map((error) => text(error));
  }

  it.each(['name', 'issuer', 'rate', 'issueDate', 'maturityDate'])(
    'T-330 mostra o 400 no campo %s indicado por fields, com foco e aria-invalid',
    async (name) => {
      // Arrange e Act
      const root = await refuseCreation([name]);

      // Assert
      const input = root.querySelector<HTMLInputElement>(`input[data-field="${name}"]`);
      expect(input?.getAttribute('aria-invalid')).toBe('true');
      expect(text(input?.closest('rf-field')?.querySelector('.rf-field__error') ?? null)).toBe(NEUTRAL_ERROR);
      expect(shownErrors(root)).toEqual([NEUTRAL_ERROR]);
      expect(document.activeElement).toBe(input);
      expect(text(root.querySelector('[role="alert"]'))).toBe('');
    },
  );

  it.each([
    ['assetType', 'Tipo'],
    ['indexType', 'Como ele rende'],
  ])('T-330 mostra o 400 no grupo %s indicado por fields, com foco e aria-invalid', async (name, legend) => {
    // Arrange e Act
    const root = await refuseCreation([name]);

    // Assert
    const group = Array.from(root.querySelectorAll('rf-choice')).find(
      (choice) => text(choice.querySelector('legend')) === legend,
    );
    const checked = group?.querySelector<HTMLInputElement>('input[type="radio"]:checked');
    expect(checked?.getAttribute('aria-invalid')).toBe('true');
    expect(text(group?.querySelector('.rf-choice__error') ?? null)).toBe(NEUTRAL_ERROR);
    expect(shownErrors(root)).toEqual([NEUTRAL_ERROR]);
    expect(document.activeElement).toBe(checked);
    expect(text(root.querySelector('[role="alert"]'))).toBe('');
  });

  it.each([[[]], [['rate', 'assetId']]])(
    'T-330 leva o 400 ao aviso do topo quando fields não aponta só campos da tela (%j)',
    async (fields) => {
      // Arrange e Act
      const root = await refuseCreation(fields);

      // Assert
      expect(text(root.querySelector('[role="alert"]'))).toBe(NEUTRAL_ERROR);
      expect(shownErrors(root)).toEqual([]);
      expect(document.activeElement).toBe(root.querySelector('[role="alert"]'));
    },
  );

  it('o envio que para na validação local limpa o aviso do topo da tentativa anterior', async () => {
    // Arrange
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);
    httpMock.expectOne('/api/Assets').flush(errorEnvelope(500, 'Falha'), { status: 500, statusText: 'Server Error' });
    await settle(harness);
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    const name = field(root, 'Como você quer chamar este investimento');
    name.value = '';
    name.dispatchEvent(new Event('input', { bubbles: true }));

    // Act
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);

    // Assert
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(name.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(name);
    httpMock.expectNone('/api/Assets');
  });

  it('T-208 limpa e foca o aviso do topo para erro geral e anuncia novamente erro repetido', async () => {
    // Arrange
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    const submit = root.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (submit === null) throw new Error('Botão de envio não encontrado.');

    // Act
    submit.click();
    await settle(harness);
    httpMock.expectOne('/api/Assets').flush(errorEnvelope(500, 'Falha'), { status: 500, statusText: 'Server Error' });
    await settle(harness);

    // Assert
    expect(text(root.querySelector('[role="alert"]'))).toBe('Ocorreu um erro inesperado. Tente de novo.');
    expect(document.activeElement).toBe(root.querySelector('[role="alert"]'));
    expect(field(root, 'Como você quer chamar este investimento').value).toBe('Reserva');

    // Act
    submit.click();
    await settle(harness);
    httpMock.expectOne('/api/Assets').flush(errorEnvelope(500, 'Falha'), { status: 500, statusText: 'Server Error' });
    await settle(harness);

    // Assert
    expect(text(root.querySelector('[role="alert"]'))).toBe('Ocorreu um erro inesperado. Tente de novo.');
    expect(document.activeElement).toBe(root.querySelector('[role="alert"]'));
  });

  it('T-207 envia o investimento, sem posição quando a caixa está desmarcada, e navega com confirmação', async () => {
    // Arrange
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    const checkbox = root.querySelector<HTMLInputElement>('rf-checkbox input');
    if (checkbox === null) throw new Error('Caixa do primeiro depósito não encontrada.');
    checkbox.click();
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);
    const request = httpMock.expectOne('/api/Assets');
    const asset = { ...exampleAsset(), id: ASSET_ID };

    // Act
    request.flush(successEnvelope(asset));
    await settle(harness);

    // Assert
    expect(router.url).toBe(`/investimentos/${ASSET_ID}`);
    expect(router.lastSuccessfulNavigation()?.extras.state?.['confirmation']).toBe('Investimento cadastrado.');
    httpMock.expectNone('/api/Positions');
    expect(store.reload).toHaveBeenCalledOnce();
  });

  it('T-209 registra o primeiro depósito e confirma o cadastro completo', async () => {
    // Arrange
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);
    httpMock.expectOne('/api/Assets').flush(successEnvelope({ ...exampleAsset(), id: ASSET_ID }));
    await settle(harness);
    const position = httpMock.expectOne('/api/Positions');

    // Act
    position.flush(successEnvelope({}));
    await settle(harness);

    // Assert
    expect(position.request.body).toEqual({
      assetId: ASSET_ID,
      investedAmount: '8000.00',
      applicationDate: '2026-11-30',
    });
    expect(router.lastSuccessfulNavigation()?.extras.state?.['confirmation']).toBe(
      'Investimento cadastrado com o primeiro depósito.',
    );
    expect(store.reload).toHaveBeenCalledOnce();
  });

  it('T-210 em falha parcial oferece o depósito pré-preenchido com o texto digitado', async () => {
    // Arrange
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);
    httpMock.expectOne('/api/Assets').flush(successEnvelope({ ...exampleAsset(), id: ASSET_ID }));
    await settle(harness);
    httpMock
      .expectOne('/api/Positions')
      .flush(errorEnvelope(400, DEPOSIT_DATE_ERROR, ['applicationDate']), { status: 400, statusText: 'Bad Request' });
    await settle(harness);

    // Act
    const depositLink = Array.from(root.querySelectorAll<HTMLAnchorElement>('a')).find((link) =>
      text(link).includes('Registrar o depósito'),
    );
    const actions = Array.from(root.querySelectorAll<HTMLAnchorElement>('.rf-notice__action [rfNoticeAction]'));

    // Assert
    expect(text(root.querySelector('h1'))).toBe('Investimento salvo');
    expect(text(root.querySelector('[role="alert"]'))).toContain(
      `O investimento foi salvo, mas o depósito não. ${DEPOSIT_DATE_ERROR} Registre o depósito de novo.`,
    );
    const depositUrl = new URL(depositLink?.getAttribute('href') ?? '', 'http://x');
    expect(depositUrl.pathname).toBe('/depositos/novo');
    expect([...depositUrl.searchParams]).toEqual([['investimento', ASSET_ID]]);
    expect(text(actions[0])).toBe('Registrar o depósito');
    expect(text(actions[1])).toBe('Ver o investimento');
    expect(store.reload).toHaveBeenCalledOnce();
  });

  it.each([
    [
      'recusa com campo',
      (): void => {
        httpMock.expectOne('/api/Positions').flush(errorEnvelope(400, DEPOSIT_DATE_ERROR, ['applicationDate']), {
          status: 400,
          statusText: 'Bad Request',
        });
      },
    ],
    [
      'falta de resposta',
      (): void => {
        httpMock.expectOne('/api/Positions').error(new ProgressEvent('error'));
      },
    ],
  ])('T-344 na %s, "Registrar o depósito" leva valor e data no estado, fora da URL', async (_case, fail) => {
    // Arrange
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);
    httpMock.expectOne('/api/Assets').flush(successEnvelope({ ...exampleAsset(), id: ASSET_ID }));
    await settle(harness);
    fail();
    await settle(harness);
    const depositLink = Array.from(root.querySelectorAll<HTMLAnchorElement>('a')).find((link) =>
      text(link).includes('Registrar o depósito'),
    );

    // Act
    depositLink?.click();
    await settle(harness);

    // Assert
    expect(router.url).toBe(`/depositos/novo?investimento=${ASSET_ID}`);
    expect(readDepositDraft(router.lastSuccessfulNavigation()?.extras.state)).toEqual({
      investedAmount: '8.000,00',
      applicationDate: '2026-11-30',
    });
  });

  it('T-338 na recusa 400 sem campo mostra só o motivo e leva ao investimento, sem pedir o depósito de novo', async () => {
    // Arrange
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);
    httpMock.expectOne('/api/Assets').flush(successEnvelope({ ...exampleAsset(), id: ASSET_ID }));
    await settle(harness);

    // Act
    httpMock
      .expectOne('/api/Positions')
      .flush(errorEnvelope(400, FULL_PORTFOLIO_ERROR), { status: 400, statusText: 'Bad Request' });
    await settle(harness);

    // Assert
    expect(text(root.querySelector('h1'))).toBe('Investimento salvo');
    expect(document.activeElement).toBe(root.querySelector('h1'));
    const alert = text(root.querySelector('[role="alert"]'));
    expect(alert).toContain(`O investimento foi salvo, mas o depósito não. ${FULL_PORTFOLIO_ERROR}`);
    expect(alert).not.toContain('Registre o depósito de novo');
    const actions = Array.from(root.querySelectorAll<HTMLAnchorElement>('.rf-notice__action [rfNoticeAction]'));
    expect(actions.map((action) => text(action))).toEqual(['Ver o investimento']);
    expect(actions[0]?.getAttribute('href')).toBe(`/investimentos/${ASSET_ID}`);
    expect(actions[0]?.classList).toContain('rf-button--primary');
    expect(store.reload).toHaveBeenCalledOnce();
  });

  it('T-257 remove a frase sobre manter o formulário na recusa 429 após salvar o investimento', async () => {
    // Arrange
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);
    httpMock.expectOne('/api/Assets').flush(successEnvelope({ ...exampleAsset(), id: ASSET_ID }));
    await settle(harness);

    // Act
    httpMock
      .expectOne('/api/Positions')
      .flush(errorEnvelope(429, 'Limite'), { status: 429, statusText: 'Too Many Requests' });
    await settle(harness);

    // Assert
    const alert = text(root.querySelector('[role="alert"]'));
    expect(alert).toContain(
      'O investimento foi salvo, mas o depósito não. Muitas alterações em pouco tempo. Aguarde alguns instantes. Registre o depósito de novo.',
    );
    expect(alert).not.toContain('O que você digitou continua aqui');
  });

  it('T-257 mostra o texto próprio do 409 na falha parcial, sem a frase sobre o formulário', async () => {
    // Arrange
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);
    httpMock.expectOne('/api/Assets').flush(successEnvelope({ ...exampleAsset(), id: ASSET_ID }));
    await settle(harness);

    // Act
    httpMock.expectOne('/api/Positions').flush(errorEnvelope(409, 'Conflito'), { status: 409, statusText: 'Conflict' });
    await settle(harness);

    // Assert
    const alert = text(root.querySelector('[role="alert"]'));
    expect(alert).toContain(
      'O investimento foi salvo, mas o depósito não. Outra alteração neste investimento chegou ao mesmo tempo. Registre o depósito de novo.',
    );
    expect(alert).not.toContain('continua aqui');
    expect(alert).not.toContain('tente de novo');
  });

  it('T-257 no 404 diz que o investimento foi excluído, sem os links para um investimento que não existe', async () => {
    // Arrange
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);
    httpMock.expectOne('/api/Assets').flush(successEnvelope({ ...exampleAsset(), id: ASSET_ID }));
    await settle(harness);

    // Act
    httpMock.expectOne('/api/Positions').flush(errorEnvelope(404, 'Não encontramos este investimento.', ['assetId']), {
      status: 404,
      statusText: 'Not Found',
    });
    await settle(harness);

    // Assert
    const alert = root.querySelector('[role="alert"]');
    expect(text(alert)).toContain('O investimento foi salvo, mas foi excluído antes do registro do depósito.');
    expect(text(alert)).not.toContain('continua aqui');
    expect(text(alert)).not.toContain('Registre o depósito de novo');
    const actions = Array.from(root.querySelectorAll<HTMLAnchorElement>('.rf-notice__action [rfNoticeAction]'));
    expect(actions.map((action) => text(action))).toEqual(['Meus investimentos']);
    expect(actions[0]?.getAttribute('href')).toBe('/investimentos');
    const links = Array.from(root.querySelectorAll('a')).map((link) => text(link));
    expect(links).not.toContain('Registrar o depósito');
    expect(links).not.toContain('Ver o investimento');
  });

  it('mostra a mensagem de conexão parcial e prioriza ver o investimento antes de registrar de novo', async () => {
    // Arrange
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);
    httpMock.expectOne('/api/Assets').flush(successEnvelope({ ...exampleAsset(), id: ASSET_ID }));
    await settle(harness);

    // Act
    httpMock.expectOne('/api/Positions').error(new ProgressEvent('error'), { status: 0 });
    await settle(harness);

    // Assert
    expect(text(root.querySelector('[role="alert"]'))).toBe(
      'O investimento foi salvo. Não tivemos resposta sobre o depósito: confira no investimento se ele já aparece antes de registrar de novo.',
    );
    const actions = Array.from(root.querySelectorAll<HTMLAnchorElement>('.rf-notice__action [rfNoticeAction]'));
    expect(text(actions[0])).toBe('Ver o investimento');
    expect(text(actions[1])).toBe('Registrar o depósito');
  });

  async function failDeposit(failure: 'bad-request' | 'connection' | 'not-found'): Promise<void> {
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(harness);
    httpMock.expectOne('/api/Assets').flush(successEnvelope({ ...exampleAsset(), id: ASSET_ID }));
    await settle(harness);
    const request = httpMock.expectOne('/api/Positions');
    if (failure === 'connection') {
      request.error(new ProgressEvent('error'), { status: 0 });
    } else if (failure === 'not-found') {
      request.flush(errorEnvelope(404, 'Não encontramos este investimento.', ['assetId']), {
        status: 404,
        statusText: 'Not Found',
      });
    } else {
      request.flush(errorEnvelope(400, DEPOSIT_DATE_ERROR, ['applicationDate']), {
        status: 400,
        statusText: 'Bad Request',
      });
    }
    await settle(harness);
  }

  it('QA-W4-03 troca a URL da falha parcial (400) pelo Detalhe do título salvo, sem navegar', async () => {
    // Arrange
    const location = TestBed.inject(Location);

    // Act
    await failDeposit('bad-request');

    // Assert
    expect(location.path()).toBe(`/investimentos/${ASSET_ID}`);
    expect(router.url).toBe('/investimentos/novo');
  });

  it('QA-W4-03 troca a URL da falha parcial sem resposta pelo Detalhe do título salvo', async () => {
    // Arrange
    const location = TestBed.inject(Location);

    // Act
    await failDeposit('connection');

    // Assert
    expect(location.path()).toBe(`/investimentos/${ASSET_ID}`);
  });

  it('QA-W4-03 no 404 do depósito troca a URL por Meus investimentos, não pelo Detalhe de um título que sumiu', async () => {
    // Arrange
    const location = TestBed.inject(Location);

    // Act
    await failDeposit('not-found');

    // Assert
    expect(location.path()).toBe('/investimentos');
  });

  it('QA-W4-03 mantém a URL do cadastro enquanto não há falha parcial', async () => {
    // Arrange e Act
    await open();

    // Assert
    expect(TestBed.inject(Location).path()).toBe('/investimentos/novo');
  });

  it('T-211 bloqueia um segundo envio enquanto o primeiro POST está pendente', async () => {
    // Arrange
    const { harness, root } = await open();
    await fillValidForm(harness, root);
    const submit = root.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (submit === null) throw new Error('Botão de envio não encontrado.');
    submit.click();
    await settle(harness);

    // Act
    submit.click();
    root.querySelector('form')?.dispatchEvent(new KeyboardEvent('submit', { bubbles: true, cancelable: true }));
    await settle(harness);

    // Assert
    expect(submit.getAttribute('aria-disabled')).toBe('true');
    httpMock.expectOne('/api/Assets');
    httpMock.expectNone('/api/Positions');
  });
});
