import { Location } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { apiEnvelopeInterceptor } from './core/http/api-envelope.interceptor';
import { errorEnvelope } from './core/http/testing/envelopes';
import { Shell } from './core/layout/shell/shell';
import { SESSION_CHANNEL } from './core/session/session-channel';
import { sessionInterceptor } from './core/session/session.interceptor';
import { SESSION_LOCKS } from './core/session/session-lock';
import { authEnvelope, FakeChannel, FakeLocks, USER_A } from './core/session/testing/session-fakes';

/** As telas de conta no app montado: rotas de verdade, shell e porta (T-388, T-391). */
describe('telas de entrar e de criar conta no app', () => {
  let fixture: ComponentFixture<Shell>;
  let root: HTMLElement;

  beforeAll(async () => {
    for (const route of routes) {
      await (route.loadChildren?.() ?? route.loadComponent?.());
    }
  });

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideLocationMocks(),
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor, sessionInterceptor])),
        provideHttpClientTesting(),
        { provide: SESSION_LOCKS, useValue: new FakeLocks() },
        { provide: SESSION_CHANNEL, useValue: new FakeChannel() },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function settle(): Promise<void> {
    for (let turn = 0; turn < 6; turn++) {
      await vi.dynamicImportSettled();
      await vi.advanceTimersByTimeAsync(5);
    }
  }

  function create(path: string): void {
    TestBed.inject(Location).go(path);
    fixture = TestBed.createComponent(Shell);
    root = fixture.nativeElement as HTMLElement;
  }

  async function open(path: string): Promise<void> {
    create(path);
    TestBed.inject(Router).initialNavigation();
    await settle();
  }

  async function refreshAs(status: 'signed-in' | 'signed-out'): Promise<void> {
    const pending = TestBed.inject(HttpTestingController).expectOne('/api/auth/refresh');
    if (status === 'signed-in') {
      pending.flush(authEnvelope(USER_A, 'token-a'));
    } else {
      pending.flush(errorEnvelope(401, 'Sua sessão terminou.'), { status: 401, statusText: 'Erro' });
    }
    await settle();
  }

  const url = (): string => TestBed.inject(Router).url;
  const heading = (): string => root.querySelector('main h1')?.textContent.trim() ?? '';
  const header = (): HTMLElement => root.querySelector('header') as HTMLElement;
  const headerLinks = (): [string, string | null][] =>
    Array.from(header().querySelectorAll('a')).map((link) => [link.textContent.trim(), link.getAttribute('href')]);

  async function click(link: HTMLAnchorElement | undefined): Promise<void> {
    link?.click();
    await settle();
  }

  const link = (scope: 'header' | 'main', name: string): HTMLAnchorElement | undefined =>
    Array.from(root.querySelectorAll<HTMLAnchorElement>(`${scope} a`)).find((item) => item.textContent.trim() === name);

  async function signInWith(email: string, password: string, registered = false): Promise<void> {
    for (const [name, value] of [
      ['email', email],
      ['password', password],
    ]) {
      const input = root.querySelector<HTMLInputElement>(`input[name="${name}"]`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    root.querySelector<HTMLButtonElement>('main button[type="submit"]')?.click();
    await settle();
    const status = registered ? 201 : 200;
    TestBed.inject(HttpTestingController)
      .expectOne(registered ? '/api/auth/register' : '/api/auth/login')
      .flush(authEnvelope(USER_A, 'token-a', status), { status, statusText: 'OK' });
    await settle();
  }

  it.each([
    ['/entrar', 'Criar conta', '/criar-conta'],
    ['/entrar?voltar=%2Fdepositos', 'Criar conta', '/criar-conta?voltar=%2Fdepositos'],
    ['/criar-conta', 'Entrar', '/entrar'],
    ['/criar-conta?voltar=%2Fdepositos', 'Entrar', '/entrar?voltar=%2Fdepositos'],
  ])('em %s, o cabeçalho já nasce com a marca e o link "%s", sem abas (T-391)', async (path, label, href) => {
    // Arrange
    create(path);

    // Act: o primeiro quadro, antes de o roteador casar a URL.
    fixture.detectChanges();
    const firstFrame = { tabs: root.querySelector('nav[aria-label="Principal"]'), links: headerLinks() };
    TestBed.inject(Router).initialNavigation();
    await settle();
    await refreshAs('signed-out');

    // Assert
    expect(firstFrame.tabs).toBeNull();
    expect(firstFrame.links).toEqual([
      ['Rende', '/'],
      [label, href],
    ]);
    expect(headerLinks()).toEqual(firstFrame.links);
    expect(root.querySelector('nav')).toBeNull();
    expect(header().textContent).not.toContain('Abrir o Rende');
    expect(root.querySelector('footer')?.textContent.trim()).toBe('Como esse projeto foi feito');
  });

  it('a marca da tela de entrada leva à Apresentação (T-391)', async () => {
    // Arrange
    await open('/entrar');
    await refreshAs('signed-out');

    // Act
    await click(header().querySelector<HTMLAnchorElement>('a.rf-shell__brand') ?? undefined);

    // Assert
    expect(url()).toBe('/');
  });

  it('"Começar agora" leva quem está fora a criar conta, e a marca de lá volta à Apresentação (T-391)', async () => {
    // Arrange
    await open('/');

    // Act
    await click(link('main', 'Começar agora'));
    await refreshAs('signed-out');

    // Assert
    expect(url()).toBe('/criar-conta');
    expect(heading()).toBe('Crie sua conta');
    expect(header().querySelector('a.rf-shell__brand')?.getAttribute('href')).toBe('/');
  });

  it('"Começar agora" leva quem já está dentro à Início (T-391)', async () => {
    // Arrange
    await open('/');

    // Act
    await click(link('main', 'Começar agora'));
    await refreshAs('signed-in');

    // Assert
    expect(url()).toBe('/inicio');
  });

  it('entrar leva ao endereço de volta, com a consulta', async () => {
    // Arrange
    await open('/entrar?voltar=%2Finicio%3Fdata%3D2026-11-30');
    await refreshAs('signed-out');

    // Act
    await signInWith(USER_A.email, 'uma senha com 15 ou mais');

    // Assert
    expect(url()).toBe('/inicio?data=2026-11-30');
  });

  it('criar conta leva à Início mesmo com endereço de volta (T-388)', async () => {
    // Arrange
    await open('/entrar?voltar=%2Fdepositos');
    await refreshAs('signed-out');
    await click(link('header', 'Criar conta'));

    // Act
    await signInWith(USER_A.email, 'uma senha com 15 ou mais', true);

    // Assert
    expect(url()).toBe('/inicio');
  });

  /** O texto sem o que é `aria-hidden` (a inicial e a seta do botão "Conta"). */
  const spokenText = (element: Element): string => {
    const copy = element.cloneNode(true) as Element;
    copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => {
      hidden.remove();
    });
    return copy.textContent.trim();
  };

  const account = (): HTMLButtonElement | undefined =>
    Array.from(header().querySelectorAll('button')).find((button) => spokenText(button) === 'Conta');

  it('dentro, o cabeçalho tem a marca, as abas e "Conta", nessa ordem, e a marca leva à Início (T-403)', async () => {
    // Arrange
    await open('/sobre-o-projeto');

    // Act
    await refreshAs('signed-in');

    // Assert
    const order = Array.from(header().querySelectorAll('a, button')).map(spokenText);
    expect(order).toHaveLength(6);
    expect(order[0]).toBe('Rende');
    expect(order[5]).toBe('Conta');
    expect(header().querySelector('a.rf-shell__brand')?.getAttribute('href')).toBe('/inicio');
    expect(link('header', 'Entrar')).toBeUndefined();
  });

  it('fora da conta, "Entrar" no lugar de "Conta", e a marca leva à Apresentação', async () => {
    // Arrange
    await open('/sobre-o-projeto');

    // Act
    await refreshAs('signed-out');

    // Assert
    expect(link('header', 'Entrar')?.getAttribute('href')).toBe('/entrar');
    expect(account()).toBeUndefined();
    expect(header().querySelector('a.rf-shell__brand')?.getAttribute('href')).toBe('/');
    expect(header().querySelector('nav[aria-label="Principal"]')).not.toBeNull();
  });

  it('enquanto não se sabe, o lugar fica reservado, sem texto', async () => {
    // Arrange / Act
    await open('/sobre-o-projeto');
    const slot = header().querySelector('.rf-shell__account');

    // Assert
    expect(slot).not.toBeNull();
    expect(slot?.textContent.trim()).toBe('');
    expect(account()).toBeUndefined();
    await refreshAs('signed-out');
  });

  it('na Apresentação, o cabeçalho não tem "Conta" nem o lugar dela', async () => {
    // Arrange
    await open('/sobre-o-projeto');
    await refreshAs('signed-in');

    // Act
    await click(header().querySelector<HTMLAnchorElement>('a.rf-shell__brand') ?? undefined);
    void TestBed.inject(Router).navigateByUrl('/');
    await settle();

    // Assert
    expect(header().querySelector('.rf-shell__account')).toBeNull();
    expect(account()).toBeUndefined();
  });

  it('sair numa tela pública leva a /entrar, com o aviso e o foco no título (T-396)', async () => {
    // Arrange
    await open('/sobre-o-projeto');
    await refreshAs('signed-in');
    document.body.append(root);
    account()?.click();
    await settle();

    // Act
    Array.from(header().querySelectorAll('button'))
      .find((button) => button.textContent.trim() === 'Sair')
      ?.click();
    await settle();
    TestBed.inject(HttpTestingController).expectOne('/api/auth/logout').flush(null, { status: 204, statusText: 'OK' });
    await settle();

    // Assert
    expect(url()).toBe('/entrar');
    expect(root.querySelector('main rf-notice')?.textContent.trim()).toBe('Você saiu da sua conta.');
    expect(document.activeElement).toBe(root.querySelector('main h1'));
    root.remove();
  });

  it('pelos links do cabeçalho, o e-mail e o endereço de volta acompanham, e a senha não', async () => {
    // Arrange
    await open('/entrar?voltar=%2Fdepositos');
    await refreshAs('signed-out');
    const email = root.querySelector<HTMLInputElement>('input[name="email"]') as HTMLInputElement;
    email.value = USER_A.email;
    email.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();

    // Act
    await click(link('header', 'Criar conta'));
    const arrived = root.querySelector<HTMLInputElement>('input[name="email"]')?.value;
    await click(link('header', 'Entrar'));

    // Assert
    expect(arrived).toBe(USER_A.email);
    expect(url()).toBe('/entrar?voltar=%2Fdepositos');
    expect(root.querySelector<HTMLInputElement>('input[name="email"]')?.value).toBe(USER_A.email);
    expect(root.querySelector<HTMLInputElement>('input[name="password"]')?.value).toBe('');
  });
});
