import { Component, inputBinding, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { AMOUNTS_HIDDEN } from '../../format/amounts-hidden';
import { RfAmount, type AmountSize } from './rf-amount';

@Component({
  selector: 'rf-amount-support-host',
  imports: [RfAmount],
  template: `
    <rf-amount label="Se você resgatar tudo hoje, recebe" [value]="51913.12" size="display">
      Você colocou R$ 48.200,00
    </rf-amount>
  `,
})
class SupportHost {}

/** O formatador põe um espaço sem quebra depois do "R$"; os textos esperados são escritos com espaço comum. */
function money(text: string): string {
  return text.replaceAll('R$ ', 'R$ ');
}

/** Os pedidos de quadro do próprio componente (o agendador do Angular também pede quadros). */
function ownFrames(spy: { mock: { calls: [FrameRequestCallback][] } }): [FrameRequestCallback][] {
  return spy.mock.calls.filter(([callback]) => callback.name === 'tick');
}

interface RenderOptions {
  value: number | null;
  size?: AmountSize;
  approximate?: boolean;
  note?: boolean;
}

describe('RfAmount', () => {
  /** O HTML do componente, sem os atributos do encapsulamento do Angular (têm números que não são do valor). */
  function markup(root: HTMLElement): string {
    return root.innerHTML.replace(/ _ng(content|host)-[\w-]+=""/g, '');
  }

  async function render(options: RenderOptions): Promise<HTMLElement> {
    const bindings = [
      inputBinding('label', () => 'Se você resgatar tudo hoje, recebe'),
      inputBinding('value', () => options.value),
      inputBinding('size', () => options.size ?? 'display'),
      inputBinding('approximate', () => options.approximate ?? false),
      inputBinding('note', () => options.note ?? false),
    ];
    const fixture = TestBed.createComponent(RfAmount, { bindings });
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function visual(root: HTMLElement): HTMLElement {
    const found = root.querySelector<HTMLElement>('.rf-amount__visual');
    if (!found) {
      throw new Error('bloco visual não renderizou');
    }
    return found;
  }

  function spoken(root: HTMLElement): HTMLElement {
    const found = root.querySelector<HTMLElement>('.cdk-visually-hidden');
    if (!found) {
      throw new Error('texto só para leitor não renderizou');
    }
    return found;
  }

  it('não reserva largura por contagem de caracteres: nada de wrapper nem variável com o tamanho do valor final (A1)', async () => {
    // Arrange e Act
    const root = await render({ value: 51913.12, size: 'display', note: true });

    // Assert
    expect(root.querySelector('.rf-amount__number')).toBeNull();
    expect(root.querySelector('[style*="--rf-amount"]')).toBeNull();
  });

  it('em display mostra R$ 51.913 e ,12 em marcação separada, o bloco visual inteiro escondido e o valor completo só para leitor (T-43)', async () => {
    // Arrange e Act
    const root = await render({ value: 51913.12, size: 'display' });

    // Assert
    const block = visual(root);
    expect(block.getAttribute('aria-hidden')).toBe('true');
    expect(block.querySelector('.rf-amount__main')?.textContent).toBe('R$ 51.913');
    expect(block.querySelector('.rf-amount__cents')?.textContent).toBe(',12');
    expect(spoken(root).textContent.trim()).toBe('R$ 51.913,12');
    expect(spoken(root).closest('[aria-hidden="true"]')).toBeNull();
  });

  it('em hero também separa os centavos', async () => {
    // Arrange e Act
    const root = await render({ value: 1003.15, size: 'hero' });

    // Assert
    expect(root.querySelector('.rf-amount__main')?.textContent).toBe('R$ 1.003');
    expect(root.querySelector('.rf-amount__cents')?.textContent).toBe(',15');
    expect(root.classList).toContain('rf-amount--hero');
  });

  it('com approximate mostra "cerca de" antes do valor, para o olho e para o leitor (T-44)', async () => {
    // Arrange e Act
    const root = await render({ value: 11900, approximate: true });

    // Assert
    expect(visual(root).textContent.trim().startsWith('cerca de')).toBe(true);
    expect(visual(root).textContent).toContain('R$ 11.900');
    expect(spoken(root).textContent.trim()).toBe('cerca de R$ 11.900,00');
  });

  it('sem approximate não mostra "cerca de" em lugar nenhum', async () => {
    // Arrange e Act
    const root = await render({ value: 11900 });

    // Assert
    expect(root.textContent).not.toContain('cerca de');
  });

  it('com value nulo mostra o traço escondido e "sem valor" só para leitor, sem número (UI-09) (T-45)', async () => {
    // Arrange e Act
    const root = await render({ value: null, approximate: true });

    // Assert
    const dash = root.querySelector('.rf-amount__empty');
    expect(dash?.textContent).toBe('—');
    expect(dash?.getAttribute('aria-hidden')).toBe('true');
    expect(spoken(root).textContent.trim()).toBe('sem valor');
    expect(root.textContent).not.toMatch(/\d/);
    expect(root.textContent).not.toContain('R$');
    expect(root.textContent).not.toContain('cerca de');
    expect(root.querySelector('.rf-amount__cents')).toBeNull();
  });

  it('em body não separa os centavos (T-46)', async () => {
    // Arrange e Act
    const root = await render({ value: 51913.12, size: 'body' });

    // Assert
    expect(root.querySelector('.rf-amount__cents')).toBeNull();
    expect(root.querySelector('.rf-amount__main')?.textContent).toBe('R$ 51.913,12');
    expect(visual(root).getAttribute('aria-hidden')).toBe('true');
    expect(spoken(root).textContent.trim()).toBe('R$ 51.913,12');
  });

  it('mostra o rótulo como texto visível e lido pelo leitor, fora do bloco escondido', async () => {
    // Arrange e Act
    const root = await render({ value: 10 });

    // Assert
    const label = root.querySelector('.rf-amount__label');
    expect(label?.textContent.trim()).toBe('Se você resgatar tudo hoje, recebe');
    expect(label?.closest('[aria-hidden="true"]')).toBeNull();
  });

  it('mostra o conteúdo projetado na linha de apoio', async () => {
    // Arrange
    const fixture = TestBed.createComponent(SupportHost);

    // Act
    await fixture.whenStable();

    // Assert
    const support = (fixture.nativeElement as HTMLElement).querySelector('.rf-amount__support');
    expect(support?.textContent.trim()).toBe('Você colocou R$ 48.200,00');
  });

  it('usa o tamanho body por padrão e a classe do tamanho no host', async () => {
    // Arrange
    const fixture = TestBed.createComponent(RfAmount, {
      bindings: [inputBinding('label', () => 'Valor'), inputBinding('value', () => 5)],
    });

    // Act
    await fixture.whenStable();

    // Assert
    expect((fixture.nativeElement as HTMLElement).classList).toContain('rf-amount--body');
  });

  it('deixa uma quebra permitida só depois do "R$" e mantém o texto do número inteiro (R1)', async () => {
    // Arrange e Act
    const root = await render({ value: 1234567.89, size: 'hero' });

    // Assert
    const main = root.querySelector('.rf-amount__main');
    expect(main?.querySelectorAll('wbr')).toHaveLength(1);
    expect(main?.textContent).toBe('R$ 1.234.567');
    expect(main?.firstChild?.textContent).toBe('R$ ');
    expect(main?.lastChild?.textContent).toBe('1.234.567');
  });

  it('com note desenha o asterisco só no bloco escondido e acrescenta "(veja a nota)" ao texto para leitor (T-114)', async () => {
    // Arrange e Act
    const root = await render({ value: 51913.12, note: true });

    // Assert
    const asterisk = root.querySelector('.rf-amount__note');
    expect(asterisk?.textContent).toBe('*');
    expect(asterisk?.closest('[aria-hidden="true"]')).toBe(visual(root));
    expect(spoken(root).textContent.trim()).toBe(money('R$ 51.913,12 (veja a nota)'));
    expect(spoken(root).textContent).not.toContain('*');
  });

  it('com note em display os centavos e o asterisco ficam no mesmo trecho sem quebra de linha (nunca o "*" sozinho)', async () => {
    // Arrange e Act
    const root = await render({ value: 51913.12, size: 'display', note: true });

    // Assert
    const tail = root.querySelector('.rf-amount__tail');
    expect(tail?.querySelector('.rf-amount__cents')?.textContent).toBe(',12');
    expect(tail?.querySelector('.rf-amount__note')?.textContent).toBe('*');
    expect(tail?.textContent).toBe(',12*');
  });

  it('com note em body (sem centavos separados) o asterisco também vai num trecho sem quebra', async () => {
    // Arrange e Act
    const root = await render({ value: 5.2, size: 'body', note: true });

    // Assert
    const tail = root.querySelector('.rf-amount__tail');
    expect(tail?.textContent).toBe('*');
    expect(tail?.previousElementSibling?.classList).toContain('rf-amount__main');
  });

  it('com note e approximate, o texto para leitor diz "cerca de", o valor e a nota, nessa ordem', async () => {
    // Arrange e Act
    const root = await render({ value: 11900, approximate: true, note: true });

    // Assert
    expect(spoken(root).textContent.trim()).toBe(money('cerca de R$ 11.900,00 (veja a nota)'));
  });

  it('sem note não desenha asterisco nem fala da nota', async () => {
    // Arrange e Act
    const root = await render({ value: 51913.12 });

    // Assert
    expect(root.querySelector('.rf-amount__note')).toBeNull();
    expect(root.textContent).not.toContain('*');
    expect(root.textContent).not.toContain('veja a nota');
  });

  it('com value nulo e note não desenha asterisco nem fala da nota (não há valor a que a nota se refira)', async () => {
    // Arrange e Act
    const root = await render({ value: null, note: true });

    // Assert
    expect(root.querySelector('.rf-amount__note')).toBeNull();
    expect(spoken(root).textContent.trim()).toBe('sem valor');
  });

  describe('com os valores escondidos (T-449, UI-19)', () => {
    beforeEach(() => {
      TestBed.configureTestingModule({ providers: [{ provide: AMOUNTS_HIDDEN, useValue: signal(true) }] });
    });

    it.each(['display', 'hero', 'body'] as const)(
      'em %s, quatro pontos para quem vê e "valor escondido" para quem ouve, e o número em lugar nenhum (T-449)',
      async (size) => {
        // Arrange e Act
        const root = await render({ value: 51913.12, size });

        // Assert
        expect(visual(root).textContent.trim()).toBe('••••');
        expect(visual(root).getAttribute('aria-hidden')).toBe('true');
        expect(spoken(root).textContent.trim()).toBe('valor escondido');
        expect(markup(root)).not.toMatch(/R\$|\d{2}/);
        expect(root.querySelector('.rf-amount__label')?.textContent).toBe('Se você resgatar tudo hoje, recebe');
      },
    );

    it('"cerca de", o asterisco e "(veja a nota)" continuam em volta (T-457)', async () => {
      // Arrange e Act
      const root = await render({ value: 11900, approximate: true, note: true });

      // Assert
      expect(visual(root).textContent.replace(/\s+/g, ' ').trim()).toBe('cerca de ••••*');
      expect(spoken(root).textContent.trim()).toBe('cerca de valor escondido (veja a nota)');
    });

    it('sem valor continua sem valor, e o zero se esconde (T-449)', async () => {
      // Arrange e Act
      const empty = await render({ value: null });
      const zero = await render({ value: 0 });

      // Assert
      expect(empty.querySelector('.rf-amount__empty')?.textContent).toBe('—');
      expect(spoken(empty).textContent).toBe('sem valor');
      expect(empty.textContent).not.toContain('•');
      expect(visual(zero).textContent.trim()).toBe('••••');
    });

    it('o sinal do valor negativo continua, porque só o número some', async () => {
      // Arrange e Act
      const root = await render({ value: -5.2 });

      // Assert
      expect(visual(root).textContent.trim()).toBe('-••••');
      expect(spoken(root).textContent.trim()).toBe('-valor escondido');
    });
  });

  describe('número que sobe (animate)', () => {
    const MOTION_ALLOWED_QUERY = '(prefers-reduced-motion: no-preference)';
    const FRAME = 16;
    const FINAL = 51913.12;
    let original: PropertyDescriptor | undefined;

    // O jsdom não tem `matchMedia`: cada teste diz se o movimento é permitido.
    function allowMotion(allowed: boolean): void {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: (query: string) => ({ matches: allowed && query === MOTION_ALLOWED_QUERY }),
      });
    }

    // Os tokens vêm do CSS global do app, que o jsdom não carrega.
    function setTokens(duration: string, ease = 'cubic-bezier(0.2, 0.8, 0.2, 1)'): void {
      document.documentElement.style.setProperty('--duration-data', duration);
      document.documentElement.style.setProperty('--ease-out', ease);
    }

    interface Mounted {
      fixture: ComponentFixture<RfAmount>;
      root: HTMLElement;
      value: ReturnType<typeof signal<number | null>>;
    }

    async function mount(initial: number | null, animate = true): Promise<Mounted> {
      const value = signal<number | null>(initial);
      const fixture = TestBed.createComponent(RfAmount, {
        bindings: [
          inputBinding('label', () => 'Se você resgatar tudo hoje, recebe'),
          inputBinding('value', value),
          inputBinding('size', () => 'display'),
          inputBinding('animate', () => animate),
        ],
      });
      await fixture.whenStable();
      return { fixture, root: fixture.nativeElement as HTMLElement, value };
    }

    async function advance({ fixture }: Mounted, ms: number): Promise<void> {
      vi.advanceTimersByTime(ms);
      await fixture.whenStable();
    }

    /** O número que está desenhado no bloco visual, lido do texto (o teste não calcula, só compara). */
    function drawn(root: HTMLElement): number {
      const main = root.querySelector('.rf-amount__main')?.textContent ?? '';
      const cents = root.querySelector('.rf-amount__cents')?.textContent ?? ',00';
      return Number(`${main.replace(/\D/g, '')}.${cents.replace(/\D/g, '')}`);
    }

    function spokenText(root: HTMLElement): string {
      return (root.querySelector('.cdk-visually-hidden')?.textContent ?? '').trim();
    }

    /** Quantos quadros passam até o desenho chegar ao valor final. */
    async function framesUntilFinal(mounted: Mounted, final: number): Promise<number> {
      for (let frames = 1; frames <= 200; frames += 1) {
        await advance(mounted, FRAME); // o primeiro quadro só marca o início da subida
        if (drawn(mounted.root) === final) {
          return frames;
        }
      }
      throw new Error('a animação não terminou em 200 quadros');
    }

    beforeEach(() => {
      original = Object.getOwnPropertyDescriptor(window, 'matchMedia');
      allowMotion(true);
      setTokens('900ms');
      vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    });

    afterEach(() => {
      vi.restoreAllMocks();
      vi.useRealTimers();
      document.documentElement.style.removeProperty('--duration-data');
      document.documentElement.style.removeProperty('--ease-out');
      if (original) {
        Object.defineProperty(window, 'matchMedia', original);
      } else {
        Reflect.deleteProperty(window, 'matchMedia');
      }
    });

    it('no primeiro quadro mostra um valor menor que o final só no bloco escondido, e o texto para leitor já tem o valor final (T-108)', async () => {
      // Arrange e Act
      const mounted = await mount(FINAL);
      await advance(mounted, FRAME * 3);

      // Assert
      const shown = drawn(mounted.root);
      expect(shown).toBeGreaterThan(0);
      expect(shown).toBeLessThan(FINAL);
      expect(visual(mounted.root).getAttribute('aria-hidden')).toBe('true');
      expect(spokenText(mounted.root)).toBe(money('R$ 51.913,12'));
    });

    it('antes de qualquer quadro o bloco visual começa em zero, sem piscar o valor final', async () => {
      // Arrange e Act
      const mounted = await mount(FINAL);

      // Assert
      expect(drawn(mounted.root)).toBe(0);
      expect(spokenText(mounted.root)).toBe(money('R$ 51.913,12'));
    });

    it('o texto para leitor não muda em nenhum quadro da subida (T-108)', async () => {
      // Arrange
      const mounted = await mount(FINAL);
      const seen = new Set<string>();

      // Act
      for (let frame = 0; frame < 70; frame += 1) {
        seen.add(spokenText(mounted.root));
        await advance(mounted, FRAME); // o primeiro quadro só marca o início da subida
      }

      // Assert
      expect([...seen]).toEqual([money('R$ 51.913,12')]);
    });

    it('sobe sem voltar atrás: cada quadro mostra um valor maior ou igual ao anterior', async () => {
      // Arrange
      const mounted = await mount(FINAL);
      let previous = 0;

      // Act e Assert
      for (let frame = 0; frame < 70; frame += 1) {
        await advance(mounted, FRAME); // o primeiro quadro só marca o início da subida
        expect(drawn(mounted.root)).toBeGreaterThanOrEqual(previous);
        previous = drawn(mounted.root);
      }
    });

    it('o último quadro mostra exatamente o value formatado, com os centavos separados (T-109)', async () => {
      // Arrange
      const mounted = await mount(FINAL);

      // Act
      await advance(mounted, 2000);

      // Assert
      expect(mounted.root.querySelector('.rf-amount__main')?.textContent).toBe(money('R$ 51.913'));
      expect(mounted.root.querySelector('.rf-amount__cents')?.textContent).toBe(',12');
      expect(spokenText(mounted.root)).toBe(money('R$ 51.913,12'));
    });

    it('depois do último quadro não pede mais nenhum', async () => {
      // Arrange
      const mounted = await mount(FINAL);
      await advance(mounted, 2000);
      const pending = vi.getTimerCount();

      // Act
      await advance(mounted, 2000);

      // Assert
      expect(vi.getTimerCount()).toBeLessThanOrEqual(pending);
      expect(drawn(mounted.root)).toBe(FINAL);
    });

    describe('esconder e mostrar (T-449)', () => {
      function hiding(initially: boolean): ReturnType<typeof signal<boolean>> {
        const hidden = signal(initially);
        TestBed.configureTestingModule({ providers: [{ provide: AMOUNTS_HIDDEN, useValue: hidden }] });
        return hidden;
      }

      it('nasce escondido sem pedir nenhum quadro (T-449)', async () => {
        // Arrange
        hiding(true);
        const requested = vi.spyOn(window, 'requestAnimationFrame');

        // Act
        const mounted = await mount(FINAL);
        await advance(mounted, FRAME * 3);

        // Assert
        expect(ownFrames(requested)).toHaveLength(0);
        expect(visual(mounted.root).textContent.trim()).toBe('••••');
      });

      it('esconder no meio da subida para a contagem na hora (T-449)', async () => {
        // Arrange
        const hidden = hiding(false);
        const mounted = await mount(FINAL);
        await advance(mounted, 300);
        expect(drawn(mounted.root)).toBeGreaterThan(0);

        // Act
        hidden.set(true);
        await mounted.fixture.whenStable();
        const requested = vi.spyOn(window, 'requestAnimationFrame');
        await advance(mounted, FRAME * 5);

        // Assert
        expect(ownFrames(requested)).toHaveLength(0);
        expect(markup(mounted.root)).not.toMatch(/R\$|\d{2}/);
      });

      it.each([
        ['depois de nascer escondido', true],
        ['depois de esconder no meio da subida', false],
      ])('mostrar traz o valor final, sem subir do zero, %s (T-449)', async (_when, initially) => {
        // Arrange
        const hidden = hiding(initially);
        const mounted = await mount(FINAL);
        await advance(mounted, 300);
        hidden.set(true);
        await mounted.fixture.whenStable();
        const requested = vi.spyOn(window, 'requestAnimationFrame');

        // Act
        hidden.set(false);
        await mounted.fixture.whenStable();

        // Assert
        expect(drawn(mounted.root)).toBe(FINAL);
        expect(ownFrames(requested)).toHaveLength(0);
      });

      it('o valor que chegou escondido aparece final, e o que chega depois de mostrar sobe (T-449)', async () => {
        // Arrange
        const hidden = hiding(true);
        const mounted = await mount(FINAL);
        mounted.value.set(20000);
        await mounted.fixture.whenStable();

        // Act
        hidden.set(false);
        await mounted.fixture.whenStable();
        const revealed = drawn(mounted.root);
        mounted.value.set(30000);
        await mounted.fixture.whenStable();

        // Assert
        expect(revealed).toBe(20000);
        expect(drawn(mounted.root)).toBe(0);
        await advance(mounted, 2000);
        expect(drawn(mounted.root)).toBe(30000);
      });
    });

    it('com movimento reduzido não pede nenhum quadro e o valor final aparece de imediato (T-110)', async () => {
      // Arrange
      allowMotion(false);
      const requested = vi.spyOn(window, 'requestAnimationFrame');

      // Act
      const mounted = await mount(FINAL);

      // Assert
      expect(ownFrames(requested)).toHaveLength(0);
      expect(drawn(mounted.root)).toBe(FINAL);
      expect(mounted.root.querySelector('.rf-amount__main')?.textContent).toBe(money('R$ 51.913'));
    });

    it('sem animate o valor final aparece de imediato e nenhum quadro é pedido', async () => {
      // Arrange
      const requested = vi.spyOn(window, 'requestAnimationFrame');

      // Act
      const mounted = await mount(FINAL, false);

      // Assert
      expect(ownFrames(requested)).toHaveLength(0);
      expect(drawn(mounted.root)).toBe(FINAL);
    });

    it('mudar o value reinicia a animação do zero até o novo valor (T-111)', async () => {
      // Arrange
      const mounted = await mount(FINAL);
      await advance(mounted, 500);
      const midway = drawn(mounted.root);
      expect(midway).toBeGreaterThan(0);

      // Act
      mounted.value.set(20000);
      await mounted.fixture.whenStable();

      // Assert
      expect(drawn(mounted.root)).toBe(0);
      expect(spokenText(mounted.root)).toBe(money('R$ 20.000,00'));
      await advance(mounted, FRAME * 3);
      expect(drawn(mounted.root)).toBeGreaterThan(0);
      expect(drawn(mounted.root)).toBeLessThan(20000);
      await advance(mounted, 2000);
      expect(drawn(mounted.root)).toBe(20000);
    });

    it('value nulo não anima: mostra o traço e não pede quadro (T-111)', async () => {
      // Arrange
      const requested = vi.spyOn(window, 'requestAnimationFrame');

      // Act
      const mounted = await mount(null);

      // Assert
      expect(ownFrames(requested)).toHaveLength(0);
      expect(mounted.root.querySelector('.rf-amount__empty')?.textContent).toBe('—');
      expect(spokenText(mounted.root)).toBe('sem valor');
    });

    it('passar de um valor a nulo para a animação e mostra o traço (T-111)', async () => {
      // Arrange
      const mounted = await mount(FINAL);
      await advance(mounted, 300);

      // Act
      mounted.value.set(null);
      await advance(mounted, 2000);

      // Assert
      expect(mounted.root.querySelector('.rf-amount__empty')?.textContent).toBe('—');
      expect(mounted.root.querySelector('.rf-amount__main')).toBeNull();
    });

    it('chegar de nulo a um valor anima do zero até ele (T-111)', async () => {
      // Arrange
      const mounted = await mount(null);

      // Act
      mounted.value.set(FINAL);
      await mounted.fixture.whenStable();
      await advance(mounted, FRAME * 3);

      // Assert
      expect(drawn(mounted.root)).toBeGreaterThan(0);
      expect(drawn(mounted.root)).toBeLessThan(FINAL);
      await advance(mounted, 2000);
      expect(drawn(mounted.root)).toBe(FINAL);
    });

    it('um valor que não é número finito não anima e aparece como veio', async () => {
      // Arrange
      const requested = vi.spyOn(window, 'requestAnimationFrame');

      // Act
      await mount(Number.POSITIVE_INFINITY);

      // Assert
      expect(ownFrames(requested)).toHaveLength(0);
    });

    it('desmontar a meio da subida cancela o quadro pendente', async () => {
      // Arrange
      const requested = vi.spyOn(window, 'requestAnimationFrame');
      const mounted = await mount(FINAL);
      await advance(mounted, FRAME * 3);
      const pendingId = requested.mock.results
        .filter((_, index) => requested.mock.calls[index]?.[0].name === 'tick')
        .at(-1)?.value as number;
      const cancelled = vi.spyOn(window, 'cancelAnimationFrame');

      // Act
      mounted.fixture.destroy();

      // Assert
      expect(cancelled).toHaveBeenCalledWith(pendingId);
    });

    it('a duração vem do token --duration-data: com um token menor a subida acaba em menos quadros (T-113)', async () => {
      // Arrange
      setTokens('900ms');
      const slow = await framesUntilFinal(await mount(FINAL), FINAL);
      setTokens('300ms');

      // Act
      const fast = await framesUntilFinal(await mount(FINAL), FINAL);

      // Assert
      expect(fast).toBeLessThan(slow);
      expect(slow).toBeGreaterThanOrEqual(Math.floor(900 / FRAME));
      expect(fast).toBeGreaterThanOrEqual(Math.floor(300 / FRAME));
      expect(fast).toBeLessThan(Math.ceil(300 / FRAME) + 3);
    });

    it('a duração em segundos do token também vale (0,3s)', async () => {
      // Arrange
      setTokens('0.3s');

      // Act
      const frames = await framesUntilFinal(await mount(FINAL), FINAL);

      // Assert
      expect(frames).toBeLessThan(Math.ceil(300 / FRAME) + 3);
    });

    it('a curva vem do token --ease-out: com a curva linear, 450 ms depois do primeiro quadro o desenho está na metade (T-113)', async () => {
      // Arrange
      setTokens('900ms', 'linear');
      const mounted = await mount(FINAL);

      // Act
      await advance(mounted, FRAME); // o primeiro quadro só marca o início da subida
      await advance(mounted, 450);

      // Assert
      expect(drawn(mounted.root)).toBeCloseTo(FINAL / 2, -3);
    });

    it('com a curva --ease-out, na metade do tempo o desenho já passou da metade (desacelera no fim)', async () => {
      // Arrange
      const mounted = await mount(FINAL);

      // Act
      await advance(mounted, FRAME); // o primeiro quadro só marca o início da subida
      await advance(mounted, 450);

      // Assert
      expect(drawn(mounted.root)).toBeGreaterThan(FINAL * 0.6);
    });

    it('sem o token --duration-data legível não anima e mostra o valor final', async () => {
      // Arrange
      document.documentElement.style.removeProperty('--duration-data');
      const requested = vi.spyOn(window, 'requestAnimationFrame');

      // Act
      const mounted = await mount(FINAL);

      // Assert
      expect(ownFrames(requested)).toHaveLength(0);
      expect(drawn(mounted.root)).toBe(FINAL);
    });
  });
});
