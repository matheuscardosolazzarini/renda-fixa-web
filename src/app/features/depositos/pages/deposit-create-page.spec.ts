import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { errorEnvelope, exampleAsset, successEnvelope } from '../../../core/http/testing/envelopes';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { DepositCreatePage } from './deposit-create-page';

@Component({ template: '<h1>Investimento</h1>' })
class DetailStub {}

const ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';
const ASSETS_PATH = '/api/Assets';
const POSITIONS_PATH = '/api/Positions';
const RN05_MESSAGE = 'ApplicationDate deve estar entre a emissão e o vencimento do título.';

function text(element: Element | null | undefined): string {
  return (element?.textContent ?? '').replace(/[ \t\r\n]+/g, ' ').trim();
}

describe('DepositCreatePage', () => {
  let httpMock: HttpTestingController;
  let reload: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    reload = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'depositos/novo', component: DepositCreatePage },
          { path: 'depositos', component: DetailStub },
          { path: 'investimentos/:id', component: DetailStub },
          { path: 'inicio', component: DetailStub },
        ]),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
        { provide: PortfolioStore, useValue: { summary: signal({}), reload } },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  async function settle(harness: RouterTestingHarness): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
      harness.fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve));
    }
  }

  async function open(url = '/depositos/novo'): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await settle(harness);
    return { harness, root: harness.routeNativeElement as HTMLElement };
  }

  function assetsRequest(): TestRequest {
    return httpMock.expectOne(ASSETS_PATH);
  }

  async function loadAsset(harness: RouterTestingHarness, root: HTMLElement, asset = exampleAsset()): Promise<void> {
    assetsRequest().flush(successEnvelope([asset]));
    await settle(harness);
    expect(root.querySelector('select')).not.toBeNull();
  }

  function field(root: HTMLElement, label: string): HTMLInputElement {
    const named = root.querySelector<HTMLInputElement>(`[aria-label="${label}"]`);
    if (named) return named;
    const labelElement = Array.from(root.querySelectorAll('label')).find((item) => text(item).includes(label));
    const control = labelElement ? root.querySelector<HTMLInputElement>(`#${labelElement.htmlFor}`) : null;
    if (!control) throw new Error(`Campo ${label} não encontrado`);
    return control;
  }

  function fieldError(root: HTMLElement, fieldName: string): Element | null {
    return (
      root.querySelector(`[data-field="${fieldName}"]`)?.closest('rf-field')?.querySelector('.rf-field__error') ?? null
    );
  }

  function fill(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  async function submit(root: HTMLElement, harness: RouterTestingHarness): Promise<void> {
    root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle(harness);
  }

  it('T-226 escolhe o investimento da URL e mostra painel, vigência e datas', async () => {
    // Arrange
    const asset = exampleAsset();
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}`);

    // Act
    await loadAsset(harness, root);

    // Assert
    expect(root.querySelector<HTMLSelectElement>('select')?.value).toBe(ASSET_ID);
    expect(text(root.querySelector('aside'))).toContain(asset.name);
    expect(text(root.querySelector('aside'))).toContain('Emissão');
    expect(text(root.querySelector('aside'))).toContain('Vencimento');
    const dateLabel = Array.from(root.querySelectorAll('label')).find((item) =>
      text(item).includes('Data do depósito'),
    );
    expect(text(dateLabel?.closest('rf-field')?.querySelector('.rf-field__hint'))).toContain('Entre');
  });

  it('T-227 ignora parâmetros inválidos', async () => {
    // Arrange
    const { harness, root } = await open(
      '/depositos/novo?investimento=desconhecido&valor=abc&dataDoDeposito=2026-13-01',
    );

    // Act
    await loadAsset(harness, root);

    // Assert
    expect(root.querySelector<HTMLSelectElement>('select')?.value).toBe('');
    expect(field(root, 'Valor, em reais').value).toBe('');
    expect(field(root, 'Data do depósito').value).toBe('');
  });

  it('T-228 preenche valor e data válidos vindos da URL', async () => {
    // Arrange
    const { harness, root } = await open('/depositos/novo?valor=8.000%2C00&dataDoDeposito=2026-11-03');

    // Act
    await loadAsset(harness, root);

    // Assert
    expect(field(root, 'Valor, em reais').value).toBe('8.000,00');
    expect(field(root, 'Data do depósito').value).toBe('2026-11-03');
  });

  it('T-229 mostra erro de data anterior à emissão sem chamar a API', async () => {
    // Arrange
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}&dataDoDeposito=2025-07-15`);
    await loadAsset(harness, root, {
      ...exampleAsset(),
      name: 'Carro novo',
      issueDate: '2025-08-20',
      maturityDate: '2027-08-20',
    });
    fill(field(root, 'Valor, em reais'), '10,00');

    // Act
    await submit(root, harness);

    // Assert
    expect(text(fieldError(root, 'applicationDate'))).toBe(
      'A data do depósito (15/07/2025) é anterior à emissão do Carro novo (20/08/2025). Confira a data no extrato e tente de novo.',
    );
    httpMock.expectNone(POSITIONS_PATH);
  });

  it('mostra Preencha a data. quando a data do depósito está vazia', async () => {
    // Arrange
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}`);
    await loadAsset(harness, root);
    fill(field(root, 'Valor, em reais'), '10,00');

    // Act
    await submit(root, harness);

    // Assert
    expect(text(fieldError(root, 'applicationDate'))).toBe('Preencha a data.');
    httpMock.expectNone(POSITIONS_PATH);
  });

  it('T-230 valida a data depois do vencimento, associa 400 da API e revalida ao trocar o investimento', async () => {
    // Arrange
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}&dataDoDeposito=2028-08-21`);
    assetsRequest().flush(
      successEnvelope([
        exampleAsset(),
        {
          ...exampleAsset(),
          id: '45e7dc84-5fd4-4f14-91de-7a2e4156cade',
          name: 'Investimento longo',
          maturityDate: '2030-06-01',
        },
      ]),
    );
    await settle(harness);
    fill(field(root, 'Valor, em reais'), '10,00');
    await submit(root, harness);
    expect(text(fieldError(root, 'applicationDate'))).toContain('é posterior ao vencimento');

    // Act: ao trocar por um título com vencimento posterior, o erro local some
    const select = root.querySelector<HTMLSelectElement>('select');
    if (!select) throw new Error('Seletor de investimento não encontrado');
    select.value = '45e7dc84-5fd4-4f14-91de-7a2e4156cade';
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await settle(harness);
    expect(fieldError(root, 'applicationDate')).toBeNull();

    // Act: mensagem conhecida da API no campo da data
    select.value = ASSET_ID;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    fill(field(root, 'Data do depósito'), '2026-11-03');
    fill(field(root, 'Valor, em reais'), '10,00');
    await submit(root, harness);
    httpMock.expectOne(POSITIONS_PATH).flush(errorEnvelope(400, RN05_MESSAGE), {
      status: 400,
      statusText: 'Bad Request',
    });
    await settle(harness);

    // Assert
    expect(text(fieldError(root, 'applicationDate'))).toBe(RN05_MESSAGE);
  });

  it('T-231 envia dinheiro como string decimal sem passar por number', async () => {
    // Arrange
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}`);
    await loadAsset(harness, root);
    fill(field(root, 'Valor, em reais'), '1.234,56');
    fill(field(root, 'Data do depósito'), '2026-11-03');

    // Act
    await submit(root, harness);
    const request = httpMock.expectOne(POSITIONS_PATH);

    // Assert
    expect((request.request.body as { investedAmount: unknown }).investedAmount).toBe('1234.56');
    request.flush(successEnvelope({}));
    await settle(harness);
  });

  it('T-232 grava, recarrega a carteira e navega ao Detalhe com confirmação', async () => {
    // Arrange
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}`);
    await loadAsset(harness, root);
    fill(field(root, 'Valor, em reais'), '1.234,56');
    fill(field(root, 'Data do depósito'), '2026-11-03');

    // Act
    await submit(root, harness);
    httpMock.expectOne(POSITIONS_PATH).flush(successEnvelope({}));
    await settle(harness);

    // Assert
    expect(TestBed.inject(Router).url).toBe(`/investimentos/${ASSET_ID}`);
    expect(TestBed.inject(Router).lastSuccessfulNavigation()?.extras.state).toEqual({
      confirmation: 'Depósito registrado.',
    });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('T-233 mostra orientação de espera no 429 e mantém os campos', async () => {
    // Arrange
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}`);
    await loadAsset(harness, root);
    fill(field(root, 'Valor, em reais'), '1.234,56');
    fill(field(root, 'Data do depósito'), '2026-11-03');

    // Act
    await submit(root, harness);
    httpMock.expectOne(POSITIONS_PATH).flush(errorEnvelope(429, 'limite'), {
      status: 429,
      statusText: 'Too Many Requests',
    });
    await settle(harness);

    // Assert
    expect(text(root.querySelector('[role="alert"]'))).toBe(
      'Muitas alterações em pouco tempo. Aguarde alguns instantes e tente de novo. O que você digitou continua aqui.',
    );
    expect(field(root, 'Valor, em reais').value).toBe('1.234,56');
    expect(field(root, 'Data do depósito').value).toBe('2026-11-03');
  });

  it('T-235 mostra o vazio para cadastrar investimento sem renderizar o formulário', async () => {
    // Arrange
    const { harness, root } = await open();

    // Act
    assetsRequest().flush(successEnvelope([]));
    await settle(harness);

    // Assert
    expect(text(root)).toContain('Cadastre um investimento antes de registrar um depósito.');
    expect(root.querySelector('form')).toBeNull();
    expect(root.querySelector('a[href="/investimentos/novo"]')).not.toBeNull();
  });

  it('T-259 voltar e Cancelar usam o destino da URL de entrada com investimento válido', async () => {
    // Arrange
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}&dataDoDeposito=2026-11-03`);
    await loadAsset(harness, root);

    // Assert
    expect(root.querySelector<HTMLAnchorElement>('.deposit-create-page__back')?.getAttribute('href')).toBe(
      `/investimentos/${ASSET_ID}`,
    );
    expect(root.querySelector<HTMLAnchorElement>('.deposit-create-page__cancel')?.getAttribute('href')).toBe(
      `/investimentos/${ASSET_ID}`,
    );
  });

  it('voltar e Cancelar apontam para Depósitos sem investimento válido na URL de entrada', async () => {
    // Arrange
    const { harness, root } = await open('/depositos/novo?investimento=desconhecido&dataDoDeposito=2026-11-03');

    // Act
    await loadAsset(harness, root);

    // Assert
    expect(root.querySelector<HTMLAnchorElement>('.deposit-create-page__back')?.getAttribute('href')).toBe(
      '/depositos',
    );
    expect(root.querySelector<HTMLAnchorElement>('.deposit-create-page__cancel')?.getAttribute('href')).toBe(
      '/depositos',
    );
  });

  it('ao tentar de novo depois de um erro de leitura leva o foco ao título da tela', async () => {
    // Arrange
    const { harness, root } = await open();
    assetsRequest().flush(errorEnvelope(500, 'erro interno'), { status: 500, statusText: 'Internal Server Error' });
    await settle(harness);
    const retry = Array.from(root.querySelectorAll('button')).find((button) => text(button) === 'Tentar de novo');

    // Act
    retry?.click();
    await settle(harness);

    // Assert
    expect(document.activeElement).toBe(root.querySelector('h1'));
    expect(root.querySelector('h1')?.getAttribute('tabindex')).toBe('-1');
    assetsRequest().flush(successEnvelope([exampleAsset()]));
  });
});
