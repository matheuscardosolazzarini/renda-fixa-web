import { Location } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { errorEnvelope, exampleAsset, successEnvelope } from '../../../core/http/testing/envelopes';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { InvestmentCreatePage } from './investment-create-page';

@Component({ template: '<h1>Destino</h1>' })
class DestinationPage {}

const ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';
const RATE_ERROR = 'Rate deve ser no máximo 500 para títulos indexados a Cdi.';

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
        { provide: PortfolioStore, useValue: store },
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
    request.flush(errorEnvelope(400, RATE_ERROR), { status: 400, statusText: 'Bad Request' });
    await settle(harness);

    // Assert
    expect(text(root.querySelector('[role="alert"]'))).toBe('');
    expect(field(root, 'Quanto do CDI, em % do CDI').getAttribute('aria-invalid')).toBe('true');
    expect(text(root.querySelector('.rf-field__error'))).toBe(RATE_ERROR);
    expect(field(root, 'Como você quer chamar este investimento').value).toBe('Reserva');
    expect(document.activeElement).toBe(field(root, 'Quanto do CDI, em % do CDI'));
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
      .flush(errorEnvelope(400, 'Data de aporte inválida.'), { status: 400, statusText: 'Bad Request' });
    await settle(harness);

    // Act
    const depositLink = Array.from(root.querySelectorAll<HTMLAnchorElement>('a')).find((link) =>
      text(link).includes('Registrar o depósito'),
    );
    const actions = Array.from(root.querySelectorAll<HTMLAnchorElement>('.rf-notice__action [rfNoticeAction]'));

    // Assert
    expect(text(root.querySelector('h1'))).toBe('Investimento salvo');
    expect(text(root.querySelector('[role="alert"]'))).toContain(
      'O investimento foi salvo, mas o depósito não. Data de aporte inválida. Registre o depósito de novo.',
    );
    const depositUrl = new URL(depositLink?.getAttribute('href') ?? '', 'http://x');
    expect(depositUrl.pathname).toBe('/depositos/novo');
    expect(depositUrl.searchParams.get('investimento')).toBe(ASSET_ID);
    expect(depositUrl.searchParams.get('valor')).toBe('8.000,00');
    expect(depositUrl.searchParams.get('dataDoDeposito')).toBe('2026-11-30');
    expect(text(actions[0])).toBe('Registrar o depósito');
    expect(text(actions[1])).toBe('Ver o investimento');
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
    httpMock
      .expectOne('/api/Positions')
      .flush(errorEnvelope(404, 'Não encontrado'), { status: 404, statusText: 'Not Found' });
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
      request.flush(errorEnvelope(404, 'Não encontrado'), { status: 404, statusText: 'Not Found' });
    } else {
      request.flush(errorEnvelope(400, 'Data de aporte inválida.'), { status: 400, statusText: 'Bad Request' });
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
