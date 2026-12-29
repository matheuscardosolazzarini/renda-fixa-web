import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of } from 'rxjs';
import { apiEnvelopeInterceptor } from '../../../core/http/api-envelope.interceptor';
import { errorEnvelope, exampleAsset, successEnvelope } from '../../../core/http/testing/envelopes';
import { PortfolioStore } from '../../../core/portfolio/portfolio.store';
import { RfConfirm, type RfConfirmOptions } from '../../../shared/ui/rf-confirm-dialog/rf-confirm-dialog';
import { InvestmentEditPage } from './investment-edit-page';

@Component({ template: '<h1>Destino</h1>' })
class DestinationPage {}

const ASSET_ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';
const ASSET_URL = `/api/Assets/${ASSET_ID}`;
const DELETE_ERROR = 'Este investimento tem depósitos e não pode ser excluído.';
const LOCKED_DATES_ERROR = 'Este investimento tem depósitos, então a emissão e o vencimento não podem mudar.';
const LOCKED_DATES = ['issueDate', 'maturityDate'];
const NOT_FOUND_ERROR = 'Não encontramos este investimento.';
const NEUTRAL_ERROR = 'Confira e tente de novo.';

describe('InvestmentEditPage', () => {
  let httpMock: HttpTestingController;
  let router: Router;
  let store: { summary: () => unknown; reload: ReturnType<typeof vi.fn> };
  let confirm: { open: ReturnType<typeof vi.fn<(options: RfConfirmOptions) => Observable<boolean>>> };

  beforeEach(() => {
    store = { summary: () => ({ referenceDate: '2026-11-30' }), reload: vi.fn() };
    confirm = { open: vi.fn<(options: RfConfirmOptions) => Observable<boolean>>(() => of(false)) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'investimentos/:id/editar', component: InvestmentEditPage },
            { path: 'investimentos/:id', component: DestinationPage },
            { path: 'investimentos', component: DestinationPage },
          ],
          withComponentInputBinding(),
        ),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
        {
          provide: PortfolioStore,
          useValue: { ...store, readingStarted: () => 0, remember: vi.fn(), forget: vi.fn() },
        },
        { provide: RfConfirm, useValue: confirm },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function text(element: Element | null | undefined): string {
    return (element?.textContent ?? '').replace(/[ \t\r\n]+/g, ' ').trim();
  }

  async function settle(harness: RouterTestingHarness): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
      harness.fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve));
    }
  }

  async function open(id = ASSET_ID): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(`/investimentos/${id}/editar`);
    await settle(harness);
    return { harness, root: harness.routeNativeElement as HTMLElement };
  }

  async function loaded(
    id = ASSET_ID,
    asset = exampleAsset(),
  ): Promise<{
    harness: RouterTestingHarness;
    root: HTMLElement;
  }> {
    const result = await open(id);
    httpMock.expectOne(`/api/Assets/${id}`).flush(successEnvelope(asset));
    await settle(result.harness);
    return result;
  }

  function field(root: HTMLElement, name: string): HTMLInputElement {
    const element = root.querySelector<HTMLInputElement>(`input[data-field="${name}"]`);
    if (!element) throw new Error(`Campo não encontrado: ${name}`);
    return element;
  }

  it('T-215 não chama a API para um id que não é GUID', async () => {
    // Arrange
    const invalid = await open('abc');

    // Act
    const invalidHeading = text(invalid.root.querySelector('h1'));

    // Assert
    expect(invalidHeading).toBe('Investimento não encontrado');
    expect(
      Array.from(invalid.root.querySelectorAll('a')).some((link) => text(link).includes('Meus investimentos')),
    ).toBe(true);
    httpMock.expectNone('/api/Assets/abc');
  });

  it('T-215 mostra não encontrado em resposta 404', async () => {
    // Arrange
    const missing = await open();

    // Act
    httpMock.expectOne(ASSET_URL).flush(errorEnvelope(404, NOT_FOUND_ERROR), {
      status: 404,
      statusText: 'Not Found',
    });
    await settle(missing.harness);

    // Assert
    expect(text(missing.root.querySelector('h1'))).toBe('Investimento não encontrado');
  });

  it('"Tentar de novo" com a resposta presa mostra o esqueleto, sem alerta nem botão; a segunda falha cria um alerta novo', async () => {
    // Arrange
    const { harness, root } = await open();
    const retryButton = (): HTMLButtonElement | undefined =>
      Array.from(root.querySelectorAll('button')).find((button) => text(button) === 'Tentar de novo');
    const fail = async (): Promise<void> => {
      httpMock.expectOne(ASSET_URL).flush(errorEnvelope(500, 'Falha'), { status: 500, statusText: 'Server Error' });
      await settle(harness);
    };
    await fail();
    const heading = root.querySelector('h1');
    const firstAlert = root.querySelector('[role="alert"]');
    expect(firstAlert).not.toBeNull();

    // Act
    retryButton()?.focus();
    retryButton()?.click();
    await settle(harness);

    // Assert: enquanto relê, o esqueleto do carregamento; o título é o mesmo e fica com o foco
    expect(text(root.querySelector('.investment-edit-page__loading .cdk-visually-hidden'))).toBe(
      'Carregando o investimento',
    );
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(retryButton()).toBeUndefined();
    expect(root.querySelector('h1')).toBe(heading);
    expect(document.activeElement).toBe(heading);

    // Act: falha de novo
    await fail();

    // Assert: um alerta novo, para o leitor de tela anunciar
    const secondAlert = root.querySelector('[role="alert"]');
    expect(secondAlert).not.toBeNull();
    expect(secondAlert).not.toBe(firstAlert);
    expect(document.activeElement).toBe(heading);

    // Act: a terceira responde
    retryButton()?.click();
    await settle(harness);
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
    await settle(harness);

    // Assert: o formulário, com o foco no <h1> dele
    expect(field(root, 'name').value).toBe('QA-01 CDB XYZ 100% CDI');
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(document.activeElement).toBe(root.querySelector('h1'));
  });

  it('T-213 no estado com dados o título vem depois do link de voltar e o Cancelar leva ao Detalhe', async () => {
    // Arrange e Act
    const { root } = await loaded();

    // Assert
    const intro = root.querySelector('.investment-edit-page__intro');
    expect(Array.from(intro?.children ?? []).map((child) => child.tagName)).toEqual(['A', 'H1']);
    expect(text(intro?.querySelector('h1'))).toBe('Editar investimento');
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    const cancel = Array.from(root.querySelectorAll('a')).find((link) => text(link) === 'Cancelar');
    expect(cancel?.getAttribute('href')).toBe(`/investimentos/${ASSET_ID}`);
    const back = intro?.querySelector('a');
    expect(back?.getAttribute('href')).toBe(cancel?.getAttribute('href'));
  });

  it('T-213 enquanto carrega mostra o título, o texto Carregando para leitor de tela e aria-busy', async () => {
    // Arrange e Act
    const { root } = await open();

    // Assert
    expect(text(root.querySelector('h1'))).toBe('Editar investimento');
    const loading = root.querySelector('.investment-edit-page__loading');
    expect(loading?.getAttribute('aria-busy')).toBe('true');
    expect(text(loading?.querySelector('.cdk-visually-hidden'))).toBe('Carregando o investimento');
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
  });

  it('T-214 envia PUT com os campos editáveis e navega ao detalhe com confirmação', async () => {
    // Arrange
    const { harness, root } = await loaded();
    field(root, 'name').value = 'Reserva atualizada';
    field(root, 'name').dispatchEvent(new Event('input', { bubbles: true }));
    root
      .querySelector<HTMLFormElement>('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle(harness);
    const request = httpMock.expectOne(ASSET_URL);

    // Act
    request.flush(successEnvelope(exampleAsset()));
    await settle(harness);

    // Assert
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      name: 'Reserva atualizada',
      issuer: 'Banco XYZ',
      rate: '100',
      issueDate: '2026-06-01',
      maturityDate: '2027-06-01',
    });
    expect(router.url).toBe(`/investimentos/${ASSET_ID}`);
    expect(router.lastSuccessfulNavigation()?.extras.state?.['confirmation']).toBe('Alterações salvas.');
    expect(store.reload).toHaveBeenCalledOnce();
  });

  it('T-216 T-331 mostra o 400 da RN-06 no topo quando nenhuma data mudou e mantém os campos', async () => {
    // Arrange e Act
    const { root } = await submitWithDates('2026-06-01', '2027-06-01');

    // Assert
    expect(text(root.querySelector('[role="alert"]'))).toBe(LOCKED_DATES_ERROR);
    expect(document.activeElement).toBe(root.querySelector('[role="alert"]'));
    expect(field(root, 'issueDate').getAttribute('aria-invalid')).toBeNull();
    expect(field(root, 'maturityDate').getAttribute('aria-invalid')).toBeNull();
    expect(field(root, 'name').value).toBe('QA-01 CDB XYZ 100% CDI');
  });

  async function refuse(
    result: { harness: RouterTestingHarness; root: HTMLElement },
    message: string,
    fields: readonly string[],
  ): Promise<void> {
    result.root
      .querySelector<HTMLFormElement>('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle(result.harness);
    httpMock
      .expectOne(ASSET_URL)
      .flush(errorEnvelope(400, message, fields), { status: 400, statusText: 'Bad Request' });
    await settle(result.harness);
  }

  function type(root: HTMLElement, name: string, value: string): void {
    const input = field(root, name);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  async function submitWithDates(
    issueDate: string,
    maturityDate: string,
    message = LOCKED_DATES_ERROR,
  ): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const result = await loaded();
    type(result.root, 'issueDate', issueDate);
    type(result.root, 'maturityDate', maturityDate);
    await refuse(result, message, LOCKED_DATES);
    return result;
  }

  function fieldError(root: HTMLElement, name: string): string {
    return text(field(root, name).closest('rf-field')?.querySelector('.rf-field__error'));
  }

  it('QA-W4-08 T-331 mostra o erro da RN-06 no campo da emissão quando só a emissão mudou', async () => {
    // Arrange e Act
    const { root } = await submitWithDates('2026-06-02', '2027-06-01', NEUTRAL_ERROR);

    // Assert
    expect(field(root, 'issueDate').getAttribute('aria-invalid')).toBe('true');
    expect(field(root, 'maturityDate').getAttribute('aria-invalid')).toBeNull();
    expect(fieldError(root, 'issueDate')).toBe(NEUTRAL_ERROR);
    expect(document.activeElement).toBe(field(root, 'issueDate'));
    expect(text(root.querySelector('[role="alert"]'))).toBe('');
  });

  it('QA-W4-08 T-331 mostra o erro da RN-06 no campo do vencimento quando só o vencimento mudou', async () => {
    // Arrange e Act
    const { root } = await submitWithDates('2026-06-01', '2027-06-02', NEUTRAL_ERROR);

    // Assert
    expect(field(root, 'maturityDate').getAttribute('aria-invalid')).toBe('true');
    expect(field(root, 'issueDate').getAttribute('aria-invalid')).toBeNull();
    expect(fieldError(root, 'maturityDate')).toBe(NEUTRAL_ERROR);
    expect(document.activeElement).toBe(field(root, 'maturityDate'));
  });

  it('QA-W4-08 T-331 mostra o erro da RN-06 nos dois campos quando as duas datas mudaram, com o foco na emissão', async () => {
    // Arrange e Act
    const { root } = await submitWithDates('2026-06-02', '2027-06-02');

    // Assert
    for (const name of LOCKED_DATES) {
      expect(field(root, name).getAttribute('aria-invalid')).toBe('true');
      expect(fieldError(root, name)).toBe(LOCKED_DATES_ERROR);
    }
    expect(document.activeElement).toBe(field(root, 'issueDate'));
  });

  it('T-331 mexer na emissão limpa o erro das duas datas', async () => {
    // Arrange
    const { harness, root } = await submitWithDates('2026-06-02', '2027-06-02');

    // Act
    type(root, 'issueDate', '2026-06-03');
    await settle(harness);

    // Assert
    expect(field(root, 'issueDate').getAttribute('aria-invalid')).toBeNull();
    expect(field(root, 'maturityDate').getAttribute('aria-invalid')).toBeNull();
  });

  it('T-331 mexer no vencimento não limpa o erro da emissão', async () => {
    // Arrange
    const { harness, root } = await submitWithDates('2026-06-02', '2027-06-02');

    // Act
    type(root, 'maturityDate', '2027-06-03');
    await settle(harness);

    // Assert
    expect(field(root, 'maturityDate').getAttribute('aria-invalid')).toBeNull();
    expect(field(root, 'issueDate').getAttribute('aria-invalid')).toBe('true');
    expect(fieldError(root, 'issueDate')).toBe(LOCKED_DATES_ERROR);
  });

  it.each(['name', 'issuer', 'rate', 'issueDate', 'maturityDate'])(
    'T-331 mostra o 400 no campo %s indicado por fields',
    async (name) => {
      // Arrange
      const result = await loaded();

      // Act
      await refuse(result, NEUTRAL_ERROR, [name]);

      // Assert
      expect(field(result.root, name).getAttribute('aria-invalid')).toBe('true');
      expect(fieldError(result.root, name)).toBe(NEUTRAL_ERROR);
      expect(result.root.querySelectorAll('.rf-field__error')).toHaveLength(1);
      expect(document.activeElement).toBe(field(result.root, name));
      expect(text(result.root.querySelector('[role="alert"]'))).toBe('');
    },
  );

  it.each([[[]], [['assetType']], [['indexType', 'rate']]])(
    'T-331 leva o 400 ao aviso do topo quando fields traz algo que a edição não muda (%j)',
    async (fields) => {
      // Arrange
      const result = await loaded();

      // Act
      await refuse(result, NEUTRAL_ERROR, fields);

      // Assert
      expect(text(result.root.querySelector('[role="alert"]'))).toBe(NEUTRAL_ERROR);
      expect(result.root.querySelectorAll('.rf-field__error')).toHaveLength(0);
    },
  );

  it('QA-W4-02 mantém o foco no h1 quando o investimento termina de carregar', async () => {
    // Arrange
    const { harness, root } = await open();
    const loadingHeading = root.querySelector<HTMLElement>('h1');
    loadingHeading?.setAttribute('tabindex', '-1');
    loadingHeading?.focus();
    expect(document.activeElement).toBe(loadingHeading);

    // Act
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
    await settle(harness);

    // Assert
    const heading = root.querySelector('h1');
    expect(text(heading)).toBe('Editar investimento');
    expect(document.activeElement).toBe(heading);
  });

  it('QA-W4-02 não leva o foco ao h1 quando ele não estava focado antes do carregamento', async () => {
    // Arrange
    const { harness, root } = await open();
    (document.activeElement as HTMLElement | null)?.blur();

    // Act
    httpMock.expectOne(ASSET_URL).flush(successEnvelope(exampleAsset()));
    await settle(harness);

    // Assert
    expect(document.activeElement).not.toBe(root.querySelector('h1'));
  });

  it('T-258 preserva todas as casas da taxa da API no campo e no PUT', async () => {
    // Arrange
    const asset = { ...exampleAsset(), rate: 6.123456 };
    const { harness, root } = await loaded(ASSET_ID, asset);

    // Act
    root
      .querySelector<HTMLFormElement>('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle(harness);

    // Assert
    expect(field(root, 'rate').value).toBe('6,123456');
    const request = httpMock.expectOne(ASSET_URL);
    expect(request.request.body).toEqual(expect.objectContaining({ rate: '6.123456' }));
    request.flush(successEnvelope(asset));
  });

  it('T-217 cancela a exclusão sem API e confirma com navegação e confirmação', async () => {
    // Arrange
    const { harness, root } = await loaded();
    const remove = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
      (button) => text(button) === 'Excluir investimento',
    );
    if (!remove) throw new Error('Botão de exclusão não encontrado.');

    // Act
    confirm.open.mockReturnValueOnce(of(false));
    remove.click();
    await settle(harness);

    // Assert
    expect(confirm.open).toHaveBeenCalledWith({
      title: 'Excluir QA-01 CDB XYZ 100% CDI?',
      message:
        'O investimento sai da sua lista. Não dá para desfazer. Só é possível excluir um investimento sem depósitos.',
      confirmLabel: 'Excluir investimento',
      cancelLabel: 'Cancelar',
    });
    httpMock.expectNone((request) => request.url === ASSET_URL && request.method === 'DELETE');

    // Arrange
    confirm.open.mockReturnValueOnce(of(true));

    // Act
    remove.click();
    await settle(harness);
    const request = httpMock.expectOne(ASSET_URL);
    request.flush(null, { status: 204, statusText: 'No Content' });
    await settle(harness);

    // Assert
    expect(request.request.method).toBe('DELETE');
    expect(router.url).toBe('/investimentos');
    expect(router.lastSuccessfulNavigation()?.extras.state?.['confirmation']).toBe(
      'O investimento QA-01 CDB XYZ 100% CDI foi excluído.',
    );
    expect(store.reload).toHaveBeenCalledOnce();
  });

  it('T-218 mostra erro do DELETE logo abaixo do botão e mantém o foco nele', async () => {
    // Arrange
    const { harness, root } = await loaded();
    confirm.open.mockReturnValue(of(true));
    const remove = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
      (button) => text(button) === 'Excluir investimento',
    );
    if (!remove) throw new Error('Botão de exclusão não encontrado.');
    // No navegador o clique foca o botão (e o CDK devolve o foco a ele ao fechar o diálogo); no jsdom, não.
    remove.focus();
    remove.click();
    await settle(harness);

    // Act
    httpMock.expectOne(ASSET_URL).flush(errorEnvelope(400, DELETE_ERROR), {
      status: 400,
      statusText: 'Bad Request',
    });
    await settle(harness);

    // Assert
    const alert = root.querySelector('[role="alert"]');
    expect(text(alert)).toBe(DELETE_ERROR);
    const notice = alert?.closest('rf-notice');
    expect(remove.nextElementSibling).toBe(notice);
    expect(notice?.querySelector('[role="alert"]')).toBe(alert);
    expect(document.activeElement).toBe(remove);
    expect(router.url).toBe(`/investimentos/${ASSET_ID}/editar`);
  });

  it('QA-W7-09 a exclusão em 404 oferece o link Ver Meus investimentos, e só ela', async () => {
    // Arrange
    const { harness, root } = await loaded();
    confirm.open.mockReturnValue(of(true));
    const remove = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
      (button) => text(button) === 'Excluir investimento',
    );
    const deleteNotice = (): Element | null => root.querySelector('.investment-edit-page__delete rf-notice');
    const refuseDelete = async (status: number): Promise<void> => {
      remove?.click();
      await settle(harness);
      httpMock.expectOne(ASSET_URL).flush(errorEnvelope(status, NOT_FOUND_ERROR), { status, statusText: 'Error' });
      await settle(harness);
    };

    // Act
    await refuseDelete(404);

    // Assert
    const link = deleteNotice()?.querySelector('a');
    expect(text(link)).toBe('Ver Meus investimentos');
    expect(link?.getAttribute('href')).toBe('/investimentos');
    expect(text(deleteNotice()?.querySelector('[role="alert"]'))).toBe(
      'Este investimento não existe mais. Ele pode ter sido excluído em outra aba.',
    );

    // Act: uma recusa diferente depois
    await refuseDelete(409);

    // Assert
    expect(deleteNotice()).not.toBeNull();
    expect(deleteNotice()?.querySelector('a')).toBeNull();
  });

  it('T-219 mostra disputa no PUT, preserva os dados e oferece o destino para o 404', async () => {
    // Arrange
    const { harness, root } = await loaded();
    const name = field(root, 'name');
    name.value = 'Reserva editada';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    root
      .querySelector<HTMLFormElement>('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle(harness);

    // Act
    httpMock.expectOne(ASSET_URL).flush(errorEnvelope(409, 'Conflito'), { status: 409, statusText: 'Conflict' });
    await settle(harness);

    // Assert
    expect(text(root.querySelector('[role="alert"]'))).toBe(
      'Outra alteração neste investimento chegou ao mesmo tempo. O que você digitou continua aqui: tente de novo.',
    );
    expect(name.value).toBe('Reserva editada');

    // Arrange
    root
      .querySelector<HTMLFormElement>('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle(harness);

    // Act
    httpMock.expectOne(ASSET_URL).flush(errorEnvelope(404, NOT_FOUND_ERROR), {
      status: 404,
      statusText: 'Not Found',
    });
    await settle(harness);

    // Assert
    const alert = root.querySelector('[role="alert"]');
    expect(text(alert)).toBe('Este investimento não existe mais. Ele pode ter sido excluído em outra aba.');
    expect(Array.from(root.querySelectorAll('a')).some((link) => text(link) === 'Ver Meus investimentos')).toBe(true);
    expect(name.value).toBe('Reserva editada');
  });

  it('o envio que para na validação local limpa o aviso do topo da tentativa anterior', async () => {
    // Arrange: um 404, que traz também o link para Meus investimentos
    const { harness, root } = await loaded();
    const submit = (): void => {
      root
        .querySelector<HTMLFormElement>('form')
        ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    };
    submit();
    await settle(harness);
    httpMock.expectOne(ASSET_URL).flush(errorEnvelope(404, NOT_FOUND_ERROR), {
      status: 404,
      statusText: 'Not Found',
    });
    await settle(harness);
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    type(root, 'name', '');

    // Act
    submit();
    await settle(harness);

    // Assert
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(field(root, 'name').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field(root, 'name'));
    httpMock.expectNone(ASSET_URL);
  });

  it('T-220 mantém o botão de exclusão em loading enquanto o DELETE aguarda', async () => {
    // Arrange
    const { harness, root } = await loaded();
    const response = new Subject<boolean>();
    confirm.open.mockReturnValue(response.asObservable());
    const remove = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
      (button) => text(button) === 'Excluir investimento',
    );
    if (!remove) throw new Error('Botão de exclusão não encontrado.');

    // Act
    remove.click();
    response.next(true);
    response.complete();
    await settle(harness);

    // Assert
    expect(remove.getAttribute('aria-disabled')).toBe('true');
    httpMock.expectOne((request) => request.url === ASSET_URL && request.method === 'DELETE');
  });
});
