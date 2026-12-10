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
const DELETE_ERROR = 'Título possui aportes e não pode ser removido.';
const ISSUE_DATE_ERROR = 'Não é possível alterar IssueDate ou MaturityDate de um título com aportes.';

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
        { provide: PortfolioStore, useValue: store },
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
    httpMock.expectOne(ASSET_URL).flush(errorEnvelope(404, `Título com id ${ASSET_ID} não encontrado.`), {
      status: 404,
      statusText: 'Not Found',
    });
    await settle(missing.harness);

    // Assert
    expect(text(missing.root.querySelector('h1'))).toBe('Investimento não encontrado');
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

  it('T-216 direciona o 400 da RN-06 ao vencimento e mantém os campos', async () => {
    // Arrange
    const { harness, root } = await loaded();
    root
      .querySelector<HTMLFormElement>('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle(harness);

    // Act
    httpMock
      .expectOne(ASSET_URL)
      .flush(errorEnvelope(400, ISSUE_DATE_ERROR), { status: 400, statusText: 'Bad Request' });
    await settle(harness);

    // Assert
    expect(text(root.querySelector('[role="alert"]'))).toBe('');
    expect(root.textContent).toContain(ISSUE_DATE_ERROR);
    expect(field(root, 'maturityDate').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field(root, 'maturityDate'));
    expect(field(root, 'name').value).toBe('QA-01 CDB XYZ 100% CDI');
  });

  async function submitWithDates(
    issueDate: string,
    maturityDate: string,
  ): Promise<{ harness: RouterTestingHarness; root: HTMLElement }> {
    const result = await loaded();
    const setDate = (name: string, value: string): void => {
      const input = field(result.root, name);
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    setDate('issueDate', issueDate);
    setDate('maturityDate', maturityDate);
    result.root
      .querySelector<HTMLFormElement>('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle(result.harness);
    httpMock
      .expectOne(ASSET_URL)
      .flush(errorEnvelope(400, ISSUE_DATE_ERROR), { status: 400, statusText: 'Bad Request' });
    await settle(result.harness);
    return result;
  }

  it('QA-W4-08 mostra o erro da RN-06 no campo da emissão quando só a emissão mudou', async () => {
    // Arrange e Act
    const { root } = await submitWithDates('2026-06-02', '2027-06-01');

    // Assert
    expect(field(root, 'issueDate').getAttribute('aria-invalid')).toBe('true');
    expect(field(root, 'maturityDate').getAttribute('aria-invalid')).toBeNull();
    expect(text(field(root, 'issueDate').closest('rf-field')?.querySelector('.rf-field__error'))).toBe(
      ISSUE_DATE_ERROR,
    );
    expect(document.activeElement).toBe(field(root, 'issueDate'));
  });

  it('QA-W4-08 mostra o erro da RN-06 no campo do vencimento quando só o vencimento mudou', async () => {
    // Arrange e Act
    const { root } = await submitWithDates('2026-06-01', '2027-06-02');

    // Assert
    expect(field(root, 'maturityDate').getAttribute('aria-invalid')).toBe('true');
    expect(field(root, 'issueDate').getAttribute('aria-invalid')).toBeNull();
    expect(document.activeElement).toBe(field(root, 'maturityDate'));
  });

  it('QA-W4-08 mostra o erro da RN-06 nos dois campos quando as duas datas mudaram, com o foco na emissão', async () => {
    // Arrange e Act
    const { root } = await submitWithDates('2026-06-02', '2027-06-02');

    // Assert
    expect(field(root, 'issueDate').getAttribute('aria-invalid')).toBe('true');
    expect(field(root, 'maturityDate').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field(root, 'issueDate'));
  });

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
    httpMock.expectOne(ASSET_URL).flush(errorEnvelope(404, `Título com id ${ASSET_ID} não encontrado.`), {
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
