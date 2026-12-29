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
const RN05_MESSAGE =
  'A data do depósito precisa estar entre a emissão (01/06/2026) e o vencimento (01/06/2027) do investimento.';
const NOT_FOUND_ERROR = 'Não encontramos este investimento.';
const NEUTRAL_ERROR = 'Confira e tente de novo.';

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
        {
          provide: PortfolioStore,
          useValue: { summary: signal({}), reload, readingStarted: () => 0, remember: vi.fn() },
        },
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

  /** Com `state`, entra pela navegação do roteador, como quem vem do cadastro com falha parcial. */
  async function open(
    url = '/depositos/novo',
    state?: Record<string, unknown>,
  ): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const harness = await RouterTestingHarness.create();
    if (state === undefined) {
      await harness.navigateByUrl(url);
    } else {
      await TestBed.inject(Router).navigateByUrl(url, { state });
    }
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

  it('T-227 T-344 investimento desconhecido, valor e data inválidos viram campo vazio, sem erro na tela', async () => {
    // Arrange
    const { harness, root } = await open('/depositos/novo?investimento=desconhecido', {
      depositDraft: { investedAmount: 'abc', applicationDate: '2026-13-01' },
    });

    // Act
    await loadAsset(harness, root);

    // Assert
    expect(root.querySelector<HTMLSelectElement>('select')?.value).toBe('');
    expect(field(root, 'Valor, em reais').value).toBe('');
    expect(field(root, 'Data do depósito').value).toBe('');
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(root.querySelector('.rf-field__error')).toBeNull();
    expect(root.querySelector('[aria-invalid="true"]')).toBeNull();
  });

  it('T-228 T-344 preenche o valor e a data que vieram no estado da navegação', async () => {
    // Arrange
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}`, {
      depositDraft: { investedAmount: '8.000,00', applicationDate: '2026-11-03' },
    });

    // Act
    await loadAsset(harness, root);

    // Assert
    expect(root.querySelector<HTMLSelectElement>('select')?.value).toBe(ASSET_ID);
    expect(field(root, 'Valor, em reais').value).toBe('8.000,00');
    expect(field(root, 'Data do depósito').value).toBe('2026-11-03');
  });

  it('T-344 não lê valor nem data da URL', async () => {
    // Arrange
    const { harness, root } = await open(
      `/depositos/novo?investimento=${ASSET_ID}&valor=8.000%2C00&dataDoDeposito=2026-11-03`,
    );

    // Act
    await loadAsset(harness, root);

    // Assert
    expect(root.querySelector<HTMLSelectElement>('select')?.value).toBe(ASSET_ID);
    expect(field(root, 'Valor, em reais').value).toBe('');
    expect(field(root, 'Data do depósito').value).toBe('');
  });

  it('T-229 mostra erro de data anterior à emissão sem chamar a API', async () => {
    // Arrange
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}`);
    await loadAsset(harness, root, {
      ...exampleAsset(),
      name: 'Carro novo',
      issueDate: '2025-08-20',
      maturityDate: '2027-08-20',
    });
    fill(field(root, 'Valor, em reais'), '10,00');
    fill(field(root, 'Data do depósito'), '2025-07-15');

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

  it('T-230 T-332 valida a data depois do vencimento, associa 400 da API e revalida ao trocar o investimento', async () => {
    // Arrange
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}`);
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
    fill(field(root, 'Data do depósito'), '2028-08-21');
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

    // Act: a RN-05 da API, apontada por fields, vai ao campo da data
    select.value = ASSET_ID;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    fill(field(root, 'Data do depósito'), '2026-11-03');
    fill(field(root, 'Valor, em reais'), '10,00');
    await submit(root, harness);
    httpMock.expectOne(POSITIONS_PATH).flush(errorEnvelope(400, RN05_MESSAGE, ['applicationDate']), {
      status: 400,
      statusText: 'Bad Request',
    });
    await settle(harness);

    // Assert
    expect(text(fieldError(root, 'applicationDate'))).toBe(RN05_MESSAGE);
  });

  async function refuseDeposit(
    status: number,
    fields: readonly string[],
    message = NEUTRAL_ERROR,
  ): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const result = await open(`/depositos/novo?investimento=${ASSET_ID}`);
    await loadAsset(result.harness, result.root);
    fill(field(result.root, 'Valor, em reais'), '10,00');
    fill(field(result.root, 'Data do depósito'), '2026-11-03');
    await submit(result.root, result.harness);
    httpMock.expectOne(POSITIONS_PATH).flush(errorEnvelope(status, message, fields), { status, statusText: 'Error' });
    await settle(result.harness);
    return result;
  }

  function control(root: HTMLElement, fieldName: string): HTMLElement | null {
    return root.querySelector<HTMLElement>(`[data-field="${fieldName}"]`);
  }

  it.each(['assetId', 'investedAmount', 'applicationDate'])(
    'T-332 mostra o 400 no campo %s indicado por fields, com foco e aria-invalid',
    async (name) => {
      // Arrange e Act
      const { root } = await refuseDeposit(400, [name]);

      // Assert
      expect(control(root, name)?.getAttribute('aria-invalid')).toBe('true');
      expect(text(fieldError(root, name))).toBe(NEUTRAL_ERROR);
      expect(root.querySelectorAll('.rf-field__error')).toHaveLength(1);
      expect(document.activeElement).toBe(control(root, name));
      expect(text(root.querySelector('[role="alert"]'))).toBe('');
    },
  );

  it('T-332 mostra a mensagem em todos os campos de fields, com o foco no primeiro da tela', async () => {
    // Arrange e Act
    const { root } = await refuseDeposit(400, ['applicationDate', 'investedAmount']);

    // Assert
    expect(text(fieldError(root, 'investedAmount'))).toBe(NEUTRAL_ERROR);
    expect(text(fieldError(root, 'applicationDate'))).toBe(NEUTRAL_ERROR);
    expect(document.activeElement).toBe(control(root, 'investedAmount'));
  });

  it('T-332 trocar o investimento limpa o erro dele e o da data', async () => {
    // Arrange
    const { harness, root } = await refuseDeposit(400, ['assetId', 'applicationDate']);
    const select = root.querySelector<HTMLSelectElement>('select');
    if (!select) throw new Error('Seletor de investimento não encontrado');
    expect(text(fieldError(root, 'assetId'))).toBe(NEUTRAL_ERROR);

    // Act
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await settle(harness);

    // Assert
    expect(fieldError(root, 'assetId')).toBeNull();
    expect(fieldError(root, 'applicationDate')).toBeNull();
  });

  it('T-332 no 404 do POST, que traz assetId em fields, mostra o aviso do topo e não marca o campo', async () => {
    // Arrange e Act
    const { root } = await refuseDeposit(404, ['assetId'], NOT_FOUND_ERROR);

    // Assert
    expect(text(root.querySelector('[role="alert"]'))).toBe(
      'Este investimento não existe mais. Ele pode ter sido excluído em outra aba.',
    );
    expect(root.querySelectorAll('.rf-field__error')).toHaveLength(0);
  });

  it.each([[[]], [['investedAmount', 'referenceDate']]])(
    'T-332 leva o 400 ao aviso do topo quando fields não aponta só campos da tela (%j)',
    async (fields) => {
      // Arrange e Act
      const { root } = await refuseDeposit(400, fields);

      // Assert
      expect(text(root.querySelector('[role="alert"]'))).toBe(NEUTRAL_ERROR);
      expect(root.querySelectorAll('.rf-field__error')).toHaveLength(0);
    },
  );

  /** O que o leitor de tela encontra no instante em que o foco chega a um campo. */
  function watchFocus(root: HTMLElement): { target: Element; invalid: string | null; description: string }[] {
    const seen: { target: Element; invalid: string | null; description: string }[] = [];
    root.addEventListener('focusin', (event) => {
      const target = event.target as HTMLElement;
      const ids = (target.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id !== '');
      seen.push({
        target,
        invalid: target.getAttribute('aria-invalid'),
        description: ids.map((id) => text(root.querySelector(`#${id}`))).join(' '),
      });
    });
    return seen;
  }

  it('o campo recusado pela API já está marcado e descrito quando recebe o foco', async () => {
    // Arrange
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}`);
    await loadAsset(harness, root);
    fill(field(root, 'Valor, em reais'), '10,00');
    fill(field(root, 'Data do depósito'), '2026-11-03');
    await submit(root, harness);
    const seen = watchFocus(root);

    // Act
    httpMock
      .expectOne(POSITIONS_PATH)
      .flush(errorEnvelope(400, NEUTRAL_ERROR, ['investedAmount']), { status: 400, statusText: 'Bad Request' });
    await settle(harness);

    // Assert
    const amount = seen.find((item) => item.target === control(root, 'investedAmount'));
    expect(amount?.invalid).toBe('true');
    expect(amount?.description).toContain(NEUTRAL_ERROR);
  });

  it('no envio recusado pela validação local, o campo já está marcado e descrito quando recebe o foco', async () => {
    // Arrange
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}`);
    await loadAsset(harness, root);
    fill(field(root, 'Valor, em reais'), '10,00');
    const seen = watchFocus(root);

    // Act: sem o `detectChanges()` do `submit()`, que renderizaria o erro antes do foco, coisa que o navegador não faz
    root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await harness.fixture.whenStable();

    // Assert
    expect(seen).toHaveLength(1);
    expect(seen[0].target).toBe(control(root, 'applicationDate'));
    expect(seen[0].invalid).toBe('true');
    expect(seen[0].description).toContain('Preencha a data.');
  });

  it('o envio que para na validação local limpa o aviso do topo da tentativa anterior', async () => {
    // Arrange
    const { harness, root } = await refuseDeposit(429, []);
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    fill(field(root, 'Valor, em reais'), '');

    // Act
    await submit(root, harness);

    // Assert
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(fieldError(root, 'investedAmount')).not.toBeNull();
    httpMock.expectNone(POSITIONS_PATH);
  });

  it('QA-W7-08 trocar o investimento limpa o aviso do topo da tentativa anterior', async () => {
    // Arrange: o 404 de um investimento excluído em outra aba
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}`);
    const otherId = '45e7dc84-5fd4-4f14-91de-7a2e4156cade';
    assetsRequest().flush(successEnvelope([exampleAsset(), { ...exampleAsset(), id: otherId, name: 'Outro' }]));
    await settle(harness);
    fill(field(root, 'Valor, em reais'), '10,00');
    fill(field(root, 'Data do depósito'), '2026-11-03');
    await submit(root, harness);
    httpMock
      .expectOne(POSITIONS_PATH)
      .flush(errorEnvelope(404, NOT_FOUND_ERROR, ['assetId']), { status: 404, statusText: 'Not Found' });
    await settle(harness);

    // Act: mexer no valor e na data não limpa o aviso, que fala do investimento
    fill(field(root, 'Valor, em reais'), '20,00');
    fill(field(root, 'Data do depósito'), '2026-11-04');
    await settle(harness);

    // Assert
    expect(root.querySelector('[role="alert"]')).not.toBeNull();

    // Act
    const select = root.querySelector<HTMLSelectElement>('select');
    if (!select) throw new Error('Seletor de investimento não encontrado');
    select.value = otherId;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await settle(harness);

    // Assert: o aviso some, o que foi digitado fica e a lista não é lida de novo (`verify` no fim)
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(field(root, 'Valor, em reais').value).toBe('20,00');
    expect(field(root, 'Data do depósito').value).toBe('2026-11-04');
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
    const { harness, root } = await open(`/depositos/novo?investimento=${ASSET_ID}`);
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
    const { harness, root } = await open('/depositos/novo?investimento=desconhecido');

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
