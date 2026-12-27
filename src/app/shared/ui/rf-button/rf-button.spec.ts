import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterLink } from '@angular/router';
import { RfButton, type ButtonVariant } from './rf-button';

@Component({ selector: 'rf-fake-destination', template: '<p>Destino</p>' })
class FakeDestination {}

@Component({
  selector: 'rf-test-host',
  imports: [RfButton, RouterLink],
  template: `
    <button rf-button id="action" [variant]="variant()" [loading]="loading()" (click)="clicks.set(clicks() + 1)">
      Cadastrar investimento
    </button>
    <form (submit)="onSubmit($event)">
      <button rf-button id="submit" type="submit" [loading]="loading()">Salvar</button>
    </form>
    <a rf-button id="link" routerLink="/destino" [loading]="loading()">Ver destino</a>
    <a rf-button id="plain" href="/fora" [loading]="loading()">Ver fora</a>
  `,
})
class TestHost {
  readonly variant = signal<ButtonVariant>('primary');
  readonly loading = signal(false);
  readonly clicks = signal(0);
  readonly submits = signal(0);

  onSubmit(event: Event): void {
    event.preventDefault();
    this.submits.set(this.submits() + 1);
  }
}

describe('RfButton', () => {
  async function create(): Promise<{
    fixture: ReturnType<typeof TestBed.createComponent<TestHost>>;
    host: TestHost;
    root: HTMLElement;
  }> {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'destino', component: FakeDestination }])],
    });
    const fixture = TestBed.createComponent(TestHost);
    await fixture.whenStable();
    return { fixture, host: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
  }

  function element(root: HTMLElement, id: string): HTMLElement {
    const found = root.querySelector<HTMLElement>(`#${id}`);
    if (!found) {
      throw new Error(`Elemento #${id} não encontrado`);
    }
    return found;
  }

  it('aplica a classe da variante e continua sendo o botão nativo, sem tabindex (T-34)', async () => {
    // Arrange
    const { fixture, host, root } = await create();
    const button = element(root, 'action') as HTMLButtonElement;

    // Act
    const defaultClasses = Array.from(button.classList);
    host.variant.set('secondary');
    await fixture.whenStable();
    const secondaryClasses = Array.from(button.classList);
    host.variant.set('link');
    await fixture.whenStable();
    const linkClasses = Array.from(button.classList);

    // Assert
    expect(button.tagName).toBe('BUTTON');
    expect(button.hasAttribute('tabindex')).toBe(false);
    expect(defaultClasses).toContain('rf-button--primary');
    expect(secondaryClasses).toContain('rf-button--secondary');
    expect(secondaryClasses).not.toContain('rf-button--primary');
    expect(linkClasses).toContain('rf-button--link');
    expect(linkClasses).not.toContain('rf-button--secondary');
  });

  it('continua sendo um link com href quando aplicado a um <a> (T-35)', async () => {
    // Arrange
    const { root } = await create();

    // Act
    const link = element(root, 'plain') as HTMLAnchorElement;

    // Assert
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('/fora');
    expect(link.classList).toContain('rf-button--primary');
    expect(link.hasAttribute('tabindex')).toBe(false);
  });

  it('em carregamento põe aria-disabled, mantém o rótulo, acrescenta "Carregando" só para leitor e continua focável (T-36)', async () => {
    // Arrange
    const { fixture, host, root } = await create();
    const button = element(root, 'action') as HTMLButtonElement;
    expect(button.hasAttribute('aria-disabled')).toBe(false);

    // Act
    host.loading.set(true);
    await fixture.whenStable();
    button.focus();

    // Assert
    const hidden = button.querySelector('.cdk-visually-hidden');
    const indicator = button.querySelector('[aria-hidden="true"]');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.disabled).toBe(false);
    expect(button.textContent).toContain('Cadastrar investimento');
    expect(hidden?.textContent.trim()).toBe('Carregando');
    expect(indicator).not.toBeNull();
    expect(indicator?.textContent.trim()).toBe('');
    expect(document.activeElement).toBe(button);
  });

  it('tira o aria-disabled e o texto "Carregando" quando o carregamento termina', async () => {
    // Arrange
    const { fixture, host, root } = await create();
    const button = element(root, 'action') as HTMLButtonElement;
    host.loading.set(true);
    await fixture.whenStable();

    // Act
    host.loading.set(false);
    await fixture.whenStable();

    // Assert
    expect(button.hasAttribute('aria-disabled')).toBe(false);
    expect(button.textContent).not.toContain('Carregando');
    expect(button.querySelector('[aria-hidden="true"]')).toBeNull();
  });

  describe('bloqueio da ação em carregamento', () => {
    it('fora do carregamento, o (click) do consumidor, o submit do formulário e a navegação funcionam (T-37)', async () => {
      // Arrange
      const { fixture, host, root } = await create();
      const router = TestBed.inject(Router);

      // Act
      (element(root, 'action') as HTMLButtonElement).click();
      (element(root, 'submit') as HTMLButtonElement).click();
      (element(root, 'link') as HTMLAnchorElement).click();
      await fixture.whenStable();

      // Assert
      expect(host.clicks()).toBe(1);
      expect(host.submits()).toBe(1);
      expect(router.url).toBe('/destino');
    });

    it('em carregamento, barra o (click) do consumidor, o submit do formulário e a navegação do <a> com routerLink (T-37)', async () => {
      // Arrange
      const { fixture, host, root } = await create();
      const router = TestBed.inject(Router);
      host.loading.set(true);
      await fixture.whenStable();

      // Act
      (element(root, 'action') as HTMLButtonElement).click();
      (element(root, 'submit') as HTMLButtonElement).click();
      (element(root, 'link') as HTMLAnchorElement).click();
      await fixture.whenStable();

      // Assert
      expect(host.clicks()).toBe(0);
      expect(host.submits()).toBe(0);
      expect(router.url).toBe('/');
    });

    it('barra o clique que nasce no rótulo de dentro do botão, não só no próprio botão', async () => {
      // Arrange
      const { fixture, host, root } = await create();
      host.loading.set(true);
      await fixture.whenStable();
      const label = element(root, 'action').querySelector<HTMLElement>('.cdk-visually-hidden');

      // Act
      label?.click();

      // Assert
      expect(host.clicks()).toBe(0);
    });

    it('registra o bloqueio na fase de captura do host, para rodar antes dos listeners do consumidor', async () => {
      // Arrange
      const register = vi.spyOn(EventTarget.prototype, 'addEventListener');

      // Act
      const { root } = await create();

      // Assert
      const action = element(root, 'action') as HTMLButtonElement;
      const captureClicks = register.mock.calls.filter(
        (call, index) =>
          register.mock.contexts[index] === action &&
          call[0] === 'click' &&
          typeof call[2] === 'object' &&
          call[2].capture === true,
      );
      expect(captureClicks).toHaveLength(1);
      register.mockRestore();
    });

    it('âncora em carregamento também bloqueia o evento auxclick (QA-W2-02)', async () => {
      // Arrange
      const { fixture, host, root } = await create();
      host.loading.set(true);
      await fixture.whenStable();
      const link = element(root, 'plain') as HTMLAnchorElement;
      const middleClick = new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true });
      const reachedConsumer = vi.fn();
      link.addEventListener('auxclick', reachedConsumer);

      // Act
      link.dispatchEvent(middleClick);

      // Assert
      expect(middleClick.defaultPrevented).toBe(true);
      expect(reachedConsumer).not.toHaveBeenCalled();
    });

    it.each([
      ['Ctrl', { ctrlKey: true }],
      ['Meta', { metaKey: true }],
      ['Shift', { shiftKey: true }],
    ])(
      'âncora em carregamento barra o clique com %s, que abriria o destino em outra aba ou janela (QA-W2-02)',
      async (_name, modifier) => {
        // Arrange
        const { fixture, host, root } = await create();
        host.loading.set(true);
        await fixture.whenStable();
        const link = element(root, 'plain') as HTMLAnchorElement;
        const click = new MouseEvent('click', { bubbles: true, cancelable: true, ...modifier });
        const reachedConsumer = vi.fn();
        link.addEventListener('click', reachedConsumer);

        // Act
        link.dispatchEvent(click);

        // Assert
        expect(click.defaultPrevented).toBe(true);
        expect(reachedConsumer).not.toHaveBeenCalled();
      },
    );

    it('fora do carregamento, o auxclick e o clique com modificador da âncora seguem o caminho normal (QA-W2-02)', async () => {
      // Arrange
      const { root } = await create();
      const link = element(root, 'plain') as HTMLAnchorElement;
      const middleClick = new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true });
      const ctrlClick = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
      const reachedConsumer = vi.fn();
      link.addEventListener('auxclick', reachedConsumer);
      link.addEventListener('click', reachedConsumer);

      // Act
      link.dispatchEvent(middleClick);
      link.dispatchEvent(ctrlClick);

      // Assert
      expect(middleClick.defaultPrevented).toBe(false);
      expect(ctrlClick.defaultPrevented).toBe(false);
      expect(reachedConsumer).toHaveBeenCalledTimes(2);
    });

    it('volta a deixar o auxclick passar quando o carregamento da âncora termina (QA-W2-02)', async () => {
      // Arrange
      const { fixture, host, root } = await create();
      host.loading.set(true);
      await fixture.whenStable();
      host.loading.set(false);
      await fixture.whenStable();
      const link = element(root, 'plain') as HTMLAnchorElement;
      const middleClick = new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true });

      // Act
      link.dispatchEvent(middleClick);

      // Assert
      expect(middleClick.defaultPrevented).toBe(false);
    });

    it('volta a deixar o clique passar quando o carregamento termina', async () => {
      // Arrange
      const { fixture, host, root } = await create();
      host.loading.set(true);
      await fixture.whenStable();
      (element(root, 'action') as HTMLButtonElement).click();
      host.loading.set(false);
      await fixture.whenStable();

      // Act
      (element(root, 'action') as HTMLButtonElement).click();

      // Assert
      expect(host.clicks()).toBe(1);
    });
  });

  describe('variante danger (T-433)', () => {
    it('aplica só a classe rf-button--danger e continua sendo o botão nativo (T-433)', async () => {
      // Arrange
      const { fixture, host, root } = await create();
      const button = element(root, 'action') as HTMLButtonElement;

      // Act
      host.variant.set('danger');
      await fixture.whenStable();

      // Assert
      expect(button.tagName).toBe('BUTTON');
      expect(button.hasAttribute('tabindex')).toBe(false);
      expect(button.classList).toContain('rf-button--danger');
      expect(button.classList).not.toContain('rf-button--primary');
      expect(button.classList).not.toContain('rf-button--secondary');
      expect(button.classList).not.toContain('rf-button--link');
    });

    it('em carregamento põe aria-disabled, continua focável e barra o clique (T-433)', async () => {
      // Arrange
      const { fixture, host, root } = await create();
      const button = element(root, 'action') as HTMLButtonElement;
      host.variant.set('danger');
      host.loading.set(true);
      await fixture.whenStable();

      // Act
      button.focus();
      button.click();

      // Assert
      expect(button.classList).toContain('rf-button--danger');
      expect(button.classList).toContain('rf-button--loading');
      expect(button.getAttribute('aria-disabled')).toBe('true');
      expect(button.disabled).toBe(false);
      expect(document.activeElement).toBe(button);
      expect(host.clicks()).toBe(0);
    });
  });

  describe('pulso ao soltar', () => {
    const MOTION_ALLOWED_QUERY = '(prefers-reduced-motion: no-preference)';
    let original: PropertyDescriptor | undefined;

    // O jsdom não tem `matchMedia`: cada teste diz se o movimento é permitido.
    function allowMotion(allowed: boolean): void {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: (query: string) => ({ matches: allowed && query === MOTION_ALLOWED_QUERY }),
      });
    }

    function release(button: HTMLElement): void {
      button.dispatchEvent(new Event('pointerup', { bubbles: true }));
    }

    function releaseKey(button: HTMLElement, key: string): void {
      button.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));
    }

    beforeEach(() => {
      original = Object.getOwnPropertyDescriptor(window, 'matchMedia');
      allowMotion(true);
    });

    afterEach(() => {
      if (original) {
        Object.defineProperty(window, 'matchMedia', original);
      } else {
        Reflect.deleteProperty(window, 'matchMedia');
      }
    });

    it('desliga data-pulsing também quando a animação é cancelada', async () => {
      // Arrange
      const { fixture, root } = await create();
      const button = element(root, 'action') as HTMLButtonElement;
      release(button);
      await fixture.whenStable();
      expect(button.hasAttribute('data-pulsing')).toBe(true);

      // Act
      button.dispatchEvent(new Event('animationcancel', { bubbles: true }));
      await fixture.whenStable();

      // Assert
      expect(button.hasAttribute('data-pulsing')).toBe(false);
    });

    it('não liga data-pulsing quando o movimento não é permitido, para não ficar preso sem animationend', async () => {
      // Arrange
      allowMotion(false);
      const { fixture, root } = await create();
      const button = element(root, 'action') as HTMLButtonElement;

      // Act
      release(button);
      releaseKey(button, 'Enter');
      releaseKey(button, ' ');
      await fixture.whenStable();

      // Assert
      expect(button.hasAttribute('data-pulsing')).toBe(false);
    });

    it('numa janela sem matchMedia, soltar não liga data-pulsing e não lança', async () => {
      // Arrange
      Reflect.deleteProperty(window, 'matchMedia');
      const { fixture, root } = await create();
      const button = element(root, 'action') as HTMLButtonElement;

      // Act
      const soltar = (): void => {
        release(button);
        releaseKey(button, 'Enter');
        releaseKey(button, ' ');
      };

      // Assert
      expect(soltar).not.toThrow();
      await fixture.whenStable();
      expect(button.hasAttribute('data-pulsing')).toBe(false);
    });

    it('pulsa ao soltar o Espaço no <button>', async () => {
      // Arrange
      const { fixture, root } = await create();
      const button = element(root, 'action') as HTMLButtonElement;

      // Act
      releaseKey(button, ' ');
      await fixture.whenStable();

      // Assert
      expect(button.hasAttribute('data-pulsing')).toBe(true);
    });

    it('não pulsa ao soltar o Espaço no <a>, que o Espaço não ativa, mas pulsa com o Enter', async () => {
      // Arrange
      const { fixture, root } = await create();
      const link = element(root, 'plain') as HTMLAnchorElement;

      // Act
      releaseKey(link, ' ');
      await fixture.whenStable();
      const pulsingAfterSpace = link.hasAttribute('data-pulsing');
      releaseKey(link, 'Enter');
      await fixture.whenStable();

      // Assert
      expect(pulsingAfterSpace).toBe(false);
      expect(link.hasAttribute('data-pulsing')).toBe(true);
    });

    it('liga data-pulsing ao soltar o primário e desliga no fim da animação', async () => {
      // Arrange
      const { fixture, root } = await create();
      const button = element(root, 'action') as HTMLButtonElement;

      // Act
      release(button);
      await fixture.whenStable();
      const pulsingAfterRelease = button.hasAttribute('data-pulsing');
      button.dispatchEvent(new Event('animationend', { bubbles: true }));
      await fixture.whenStable();

      // Assert
      expect(pulsingAfterRelease).toBe(true);
      expect(button.hasAttribute('data-pulsing')).toBe(false);
    });

    it('liga data-pulsing também no secundário', async () => {
      // Arrange
      const { fixture, host, root } = await create();
      host.variant.set('secondary');
      await fixture.whenStable();
      const button = element(root, 'action') as HTMLButtonElement;

      // Act
      release(button);
      await fixture.whenStable();

      // Assert
      expect(button.hasAttribute('data-pulsing')).toBe(true);
    });

    it('liga data-pulsing também na danger (T-433)', async () => {
      // Arrange
      const { fixture, host, root } = await create();
      host.variant.set('danger');
      await fixture.whenStable();
      const button = element(root, 'action') as HTMLButtonElement;

      // Act
      release(button);
      await fixture.whenStable();

      // Assert
      expect(button.classList).toContain('rf-button--danger');
      expect(button.hasAttribute('data-pulsing')).toBe(true);
    });

    it('não pulsa no link', async () => {
      // Arrange
      const { fixture, host, root } = await create();
      host.variant.set('link');
      await fixture.whenStable();
      const button = element(root, 'action') as HTMLButtonElement;

      // Act
      release(button);
      await fixture.whenStable();

      // Assert
      expect(button.hasAttribute('data-pulsing')).toBe(false);
    });

    it('não pulsa em carregamento', async () => {
      // Arrange
      const { fixture, host, root } = await create();
      host.loading.set(true);
      await fixture.whenStable();
      const button = element(root, 'action') as HTMLButtonElement;

      // Act
      release(button);
      await fixture.whenStable();

      // Assert
      expect(button.hasAttribute('data-pulsing')).toBe(false);
    });
  });
});
