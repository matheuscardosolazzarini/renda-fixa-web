import { expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { expectNoViolations } from './support/axe';
import { useBrowserFont200 } from './support/fonte';
import { APP_URL } from './support/servers';
import { test } from './support/sessao-simulada';
import { listAnimations, openStory } from './support/storybook';
import { screenTransitionEnded } from './support/transicao';

// W9: o painel "Conta" do desenho novo num navegador de verdade (P2: T-439 a T-442, e o axe das histórias "Perigo", do
// T-433), com o interruptor "Esconder valores" (P6: T-439 e T-466).

const LONG_EMAIL = `${'um-nome-muito-comprido.'.repeat(5)}pessoa@um-dominio-tambem-comprido.example.com`;

/** Os quatro pontos do trajeto em que as transições são paradas, como fração de `--duration-base`. */
const FRACTIONS = [0.25, 0.5, 0.75, 1] as const;

interface Parts {
  banner: Locator;
  account: Locator;
  panel: Locator;
  hideAmounts: Locator;
  signOut: Locator;
}

function parts(page: Page): Parts {
  const banner = page.getByRole('banner');
  return {
    banner,
    account: banner.getByRole('button', { name: 'Conta', exact: true }),
    panel: page.locator('#rf-account-panel'),
    hideAmounts: banner.getByRole('switch', { name: 'Esconder valores' }),
    // Em carregamento o nome ganha "Carregando".
    signOut: banner.getByRole('button', { name: /^Sair( ?Carregando)?$/ }),
  };
}

async function openAbout(page: Page, width = 1280): Promise<Parts> {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`${APP_URL}/sobre-o-projeto`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const found = parts(page);
  await expect(found.account).toBeVisible();
  return found;
}

async function openPanel(page: Page, width = 1280): Promise<Parts> {
  const found = await openAbout(page, width);
  await found.account.click();
  await expect(found.signOut).toBeVisible();
  return found;
}

/** Com o foco em "Conta" e o painel aberto: o interruptor vem antes de "Sair". */
async function tabToSignOut(page: Page): Promise<void> {
  await page.keyboard.press('Tab');
  await expect(parts(page).hideAmounts).toBeFocused();
  await page.keyboard.press('Tab');
}

/** A saída responde erro: a pessoa continua dentro, com o aviso no painel. */
async function refuseSignOut(context: BrowserContext): Promise<void> {
  await context.route('**/api/auth/logout', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ statusCode: 500, success: false, message: 'Falhou.', data: null }),
    }),
  );
}

/** O valor computado de uma propriedade com o token: o navegador resolve o `var()`, sem repetir o valor aqui. */
async function resolved(page: Page, property: string, value: string): Promise<string> {
  return page.evaluate(
    ([name, text]) => {
      const probe = document.createElement('div');
      probe.style.setProperty(name, text);
      document.body.append(probe);
      const computed = getComputedStyle(probe).getPropertyValue(name);
      probe.remove();
      return computed;
    },
    [property, value] as const,
  );
}

const colorOf = (page: Page, token: string): Promise<string> => resolved(page, 'color', `var(${token})`);

interface Look {
  text: string;
  icon: string;
  border: string;
  /** O quanto o fundo coral (`::before`) cobre o botão: de 0 a 1. */
  fill: number;
}

async function lookOf(button: Locator): Promise<Look> {
  return button.evaluate((element) => {
    const style = getComputedStyle(element);
    const transform = getComputedStyle(element, '::before').transform;
    const icon = element.querySelector('svg');
    return {
      text: style.color,
      icon: icon === null ? '' : getComputedStyle(icon).color,
      border: style.borderTopColor,
      fill: transform === 'none' ? 1 : new DOMMatrix(transform).a,
    };
  });
}

/** Repouso: texto e ícone coral, borda discreta, sem fundo. */
async function restLook(page: Page): Promise<Look> {
  const negative = await colorOf(page, '--color-negative');
  return { text: negative, icon: negative, border: await colorOf(page, '--color-danger-border'), fill: 0 };
}

/** Preenchido: fundo coral, texto e ícone escuros, borda do mesmo coral (sem filete escuro em volta). */
async function filledLook(page: Page): Promise<Look> {
  const dark = await colorOf(page, '--color-on-accent');
  return { text: dark, icon: dark, border: await colorOf(page, '--color-negative'), fill: 1 };
}

const styleOf = (locator: Locator, property: string): Promise<string> =>
  locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

async function useLongEmail(context: BrowserContext): Promise<void> {
  await context.route('**/api/auth/refresh', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        statusCode: 200,
        success: true,
        message: null,
        data: {
          accessToken: 'token-de-mentira',
          expiresAt: '2099-01-01T00:00:00+00:00',
          user: { id: '7c1f0e52-3a4b-4e0d-9b8a-2d5c6f1a9e01', email: LONG_EMAIL },
        },
      }),
    }),
  );
}

/** O painel e tudo o que há nele cabem na tela, sem corte e sem rolagem de lado. */
async function expectPanelFits(panel: Locator): Promise<void> {
  const measured = await panel.evaluate((element) => {
    const box = (node: Element): { left: number; right: number; cut: number } => {
      const rect = node.getBoundingClientRect();
      return { left: rect.left, right: rect.right, cut: node.scrollWidth - node.clientWidth };
    };
    return {
      viewport: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
      panel: box(element),
      content: Array.from(element.querySelectorAll('p, button, label, input')).map(box),
    };
  });
  expect(measured.panel.left, 'a borda esquerda do painel').toBeGreaterThanOrEqual(0);
  expect(measured.panel.right, 'a borda direita do painel').toBeLessThanOrEqual(measured.viewport);
  expect(measured.scroll, 'sem rolagem de lado').toBeLessThanOrEqual(measured.viewport);
  for (const content of measured.content) {
    expect(content.cut, 'nada cortado dentro do painel').toBeLessThanOrEqual(0);
    expect(content.left).toBeGreaterThanOrEqual(measured.panel.left);
    expect(content.right).toBeLessThanOrEqual(measured.panel.right);
  }
}

/** O navegador recusa guardar qualquer coisa. */
async function refuseStorage(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Sem espaço.', 'QuotaExceededError');
    };
  });
}

test.describe('painel "Conta": tamanho e quebra (T-439)', () => {
  for (const width of [320, 390, 1280] as const) {
    for (const font of [100, 200] as const) {
      test(`em ${String(width)} px com a fonte em ${String(font)}%, o painel cabe na tela e o e-mail aparece inteiro (T-439)`, async ({
        page,
        context,
      }) => {
        // Arrange
        await useLongEmail(context);
        await openAbout(page, width);
        if (font === 200) await useBrowserFont200(page);

        // Act
        const { banner, account, panel, signOut } = parts(page);
        await account.click();

        // Assert
        await expect(panel.getByText('Você entrou como', { exact: true })).toBeVisible();
        const email = banner.getByText(LONG_EMAIL, { exact: true });
        await expect(email).toBeVisible();
        await expectPanelFits(panel);
        await expect(signOut).toBeVisible();
      });

      test(`em ${String(width)} px com a fonte em ${String(font)}%, cabem também o aviso do interruptor e o da saída (T-439, T-466)`, async ({
        page,
        context,
      }) => {
        // Arrange
        await useLongEmail(context);
        await refuseSignOut(context);
        await refuseStorage(page);
        const { account, panel, hideAmounts, signOut } = await openAbout(page, width);
        if (font === 200) await useBrowserFont200(page);
        await account.click();

        // Act
        await panel.getByText('Esconder valores', { exact: true }).click();
        await signOut.click();
        await expect(panel.getByRole('alert')).toBeVisible();

        // Assert
        await expect(hideAmounts).toBeChecked();
        await expect(hideAmounts).toHaveAccessibleDescription(
          'Este navegador não guardou a escolha. Ela vale só nesta aba, até recarregar.',
        );
        await expectPanelFits(panel);
        const row = await panel.locator('.rf-checkbox__label').boundingBox();
        expect(row?.height, 'a linha do interruptor').toBeGreaterThanOrEqual(44);
        await expectNoViolations(page);
      });
    }
  }
});

test.describe('"Sair": as cores em cada estado (T-440)', () => {
  test('repouso, hover, pressionado e foco pelo teclado (T-440)', async ({ page }) => {
    // Arrange
    const { account, panel, signOut } = await openPanel(page);
    const rest = await restLook(page);
    const filled = await filledLook(page);

    // Act / Assert: repouso
    expect(await lookOf(signOut)).toEqual(rest);

    // Act / Assert: o mouse em cima
    await signOut.hover();
    expect(await lookOf(signOut)).toEqual(filled);

    // Act / Assert: pressionado, sem o hover (o ponteiro sai de cima com o botão apertado, e o :active fica). Sai para
    // dentro do painel: soltar fora dele contaria como clique fora, que fecha.
    await page.mouse.down();
    await panel.getByText('Você entrou como').hover();
    expect(await lookOf(signOut)).toEqual(filled);
    await page.mouse.up();
    expect(await lookOf(signOut)).toEqual(rest);

    // Act / Assert: o teclado
    await account.focus();
    await tabToSignOut(page);
    await expect(signOut).toBeFocused();
    expect(await lookOf(signOut)).toEqual(filled);
    expect(await styleOf(signOut, 'outline-offset')).toBe(
      await resolved(page, 'outline-offset', 'var(--focus-offset-strong)'),
    );
    expect(await styleOf(signOut, 'outline-style')).toBe('solid');
  });

  test('saindo, com o mouse em cima, são as cores de repouso (T-440)', async ({ page, context }) => {
    // Arrange: a saída fica sem resposta.
    await context.route('**/api/auth/logout', () => undefined);
    const { signOut } = await openPanel(page);
    const rest = await restLook(page);
    await signOut.hover();

    // Act
    await page.mouse.down();
    await page.mouse.up();

    // Assert
    await expect(signOut).toHaveAttribute('aria-disabled', 'true');
    expect(await lookOf(signOut)).toEqual(rest);
    await page.mouse.down();
    expect(await lookOf(signOut), 'pressionar de novo não muda').toEqual(rest);
    await page.mouse.up();
  });

  test('saindo, acionado pelo teclado, são as cores de repouso, e o anel continua (T-440)', async ({
    page,
    context,
  }) => {
    // Arrange
    await context.route('**/api/auth/logout', () => undefined);
    const { account, signOut } = await openPanel(page);
    const rest = await restLook(page);
    await account.focus();
    await tabToSignOut(page);
    await expect(signOut).toBeFocused();

    // Act
    await page.keyboard.press('Enter');

    // Assert
    await expect(signOut).toHaveAttribute('aria-disabled', 'true');
    await expect(signOut).toBeFocused();
    expect(await lookOf(signOut)).toEqual(rest);
    expect(await styleOf(signOut, 'outline-offset')).toBe(
      await resolved(page, 'outline-offset', 'var(--focus-offset-strong)'),
    );
  });

  test.describe('no toque', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

    const colors = (button: Locator): Promise<string[]> =>
      button.evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.color, style.backgroundColor, style.borderTopColor];
      });

    test('depois do toque, "Conta" e "Sair" voltam às cores de repouso (T-440)', async ({ page, context }) => {
      // Arrange
      await refuseSignOut(context);
      await page.goto(`${APP_URL}/sobre-o-projeto`);
      const { account, signOut } = parts(page);
      await expect(account).toBeVisible();
      expect(await page.evaluate(() => matchMedia('(hover: hover)').matches), 'um aparelho sem hover').toBe(false);
      const accountAtRest = await colors(account);
      const signOutAtRest = await restLook(page);

      // Act / Assert: "Conta". O Chromium segura o :active por um instante depois do toque: a cor volta, e não fica.
      await account.tap();
      await expect(signOut).toBeVisible();
      await expect.poll(() => colors(account)).toEqual(accountAtRest);

      // Act / Assert: "Sair", com a saída devolvendo erro
      await signOut.tap();
      await expect(page.getByRole('banner').getByRole('alert')).toBeVisible();
      await expect(signOut).not.toHaveAttribute('aria-disabled', 'true');
      await expect.poll(() => lookOf(signOut)).toEqual(signOutAtRest);
    });

    for (const [name, story] of [
      ['o primário', 'componentes-botão--primario'],
      ['o link', 'componentes-botão--link'],
    ] as const) {
      test(`depois do toque, ${name} volta às cores de repouso (T-440)`, async ({ page }) => {
        // Arrange
        await openStory(page, story);
        const button = page.getByRole('button').first();
        const atRest = await colors(button);

        // Act
        await button.tap();

        // Assert
        await expect.poll(() => colors(button)).toEqual(atRest);
      });
    }
  });
});

test.describe('histórias "Perigo" (T-433)', () => {
  for (const story of ['componentes-botão--perigo', 'componentes-botão--perigo-carregando']) {
    test(`a história ${story} não tem violação do axe (T-433)`, async ({ page }) => {
      // Arrange / Act
      await openStory(page, story);
      await expect(page.locator('.rf-button--danger')).toBeVisible();

      // Assert
      await expectNoViolations(page);
    });
  }
});

test.describe('movimento reduzido (T-441)', () => {
  test('nada anda nem anima: a seta já está virada, o ícone fica parado e o botão não afunda (T-441)', async ({
    page,
  }) => {
    // Arrange
    const { account, panel, signOut } = await openAbout(page);
    const chevron = account.locator('svg');
    const icon = signOut.locator('svg');
    const scaleX = (locator: Locator): Promise<number> =>
      locator.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a);

    // Act
    await account.click();

    // Assert
    expect(await scaleX(chevron), 'a seta virada de uma vez').toBeCloseTo(-1, 5);
    expect(await styleOf(panel, 'animation-name')).toBe('none');
    expect(await listAnimations(page)).toEqual([]);

    // Act / Assert: hover
    await signOut.hover();
    expect(await styleOf(icon, 'transform')).toBe('none');
    expect(await listAnimations(page)).toEqual([]);

    // Act / Assert: pressionado
    await page.mouse.down();
    expect(await styleOf(signOut, 'transform')).toBe('none');
    expect(await styleOf(icon, 'transform')).toBe('none');
    expect(await listAnimations(page)).toEqual([]);
    await panel.getByText('Você entrou como').hover();
    await page.mouse.up();

    // Act / Assert: foco pelo teclado
    await account.focus();
    await tabToSignOut(page);
    await expect(signOut).toBeFocused();
    expect(await styleOf(icon, 'transform')).toBe('none');
    expect(await listAnimations(page)).toEqual([]);
  });

  test.describe('com movimento permitido', () => {
    test.use({ reducedMotion: 'no-preference' });

    /** Para toda transição que começar, para o teste as pôr no ponto que quiser. */
    async function freezeTransitions(page: Page): Promise<void> {
      await page.evaluate(() => {
        document.addEventListener(
          'transitionrun',
          () => {
            for (const animation of document.getAnimations()) {
              if (animation instanceof CSSTransition) animation.pause();
            }
          },
          true,
        );
      });
    }

    async function pausedTransitions(page: Page): Promise<number> {
      return page.evaluate(
        () =>
          document.getAnimations().filter((item) => item instanceof CSSTransition && item.playState === 'paused')
            .length,
      );
    }

    /** Guarda as transições paradas e devolve a função que as leva a um instante, em milissegundos. */
    async function holdTransitions(page: Page): Promise<(ms: number) => Promise<void>> {
      // Texto, ícone e fundo, no mínimo.
      await expect.poll(() => pausedTransitions(page)).toBeGreaterThanOrEqual(3);
      const held = await page.evaluateHandle(() =>
        document.getAnimations().filter((item) => item instanceof CSSTransition),
      );
      return async (ms) => {
        await held.evaluate((animations, time) => {
          for (const animation of animations) animation.currentTime = time;
        }, ms);
      };
    }

    async function finishTransitions(page: Page): Promise<void> {
      await page.evaluate(() => {
        for (const animation of document.getAnimations()) {
          if (animation instanceof CSSTransition) animation.finish();
        }
      });
    }

    interface Painted {
      part: string;
      color: string;
      background: string;
    }

    /** A cor do texto e a do ícone, cada uma com o fundo que está debaixo do centro dela. */
    async function painted(button: Locator): Promise<Painted[]> {
      return button.evaluate((element) => {
        const before = getComputedStyle(element, '::before');
        const box = element.getBoundingClientRect();
        const border = parseFloat(getComputedStyle(element).borderLeftWidth);
        const scale = before.transform === 'none' ? 1 : new DOMMatrix(before.transform).a;
        const edge = box.left + border + scale * (box.width - 2 * border);
        const panel = element.closest('#rf-account-panel') as Element;
        const surface = getComputedStyle(panel).backgroundColor;
        const icon = element.querySelector('svg') as SVGElement;
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node !== null && node.textContent?.trim() !== 'Sair') node = walker.nextNode();
        const range = document.createRange();
        range.selectNodeContents(node as Node);
        const measured = [
          { part: 'texto', rect: range.getBoundingClientRect(), color: getComputedStyle(element).color },
          { part: 'ícone', rect: icon.getBoundingClientRect(), color: getComputedStyle(icon).color },
        ];
        return measured.map(({ part, rect, color }) => ({
          part,
          color,
          background: rect.left + rect.width / 2 <= edge ? before.backgroundColor : surface,
        }));
      });
    }

    function contrast(first: string, second: string): number {
      const luminance = (color: string): number => {
        expect(color).toMatch(/^rgba?\(/);
        const [red, green, blue] = (color.match(/[\d.]+/g) ?? []).slice(0, 3).map((value) => {
          const channel = Number(value) / 255;
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      };
      const [dark, light] = [luminance(first), luminance(second)].sort((a, b) => a - b);
      return (light + 0.05) / (dark + 0.05);
    }

    async function baseDuration(page: Page): Promise<number> {
      return parseFloat(await resolved(page, 'transition-duration', 'var(--duration-base)')) * 1000;
    }

    /** Percorre o trajeto e confere, em cada ponto, que texto e ícone se distinguem do fundo em que estão. */
    async function expectReadableAlongTheWay(page: Page, button: Locator, way: string): Promise<void> {
      const seek = await holdTransitions(page);
      const base = await baseDuration(page);
      for (const fraction of FRACTIONS) {
        await seek(fraction * base);
        for (const { part, color, background } of await painted(button)) {
          expect(
            contrast(color, background),
            `${way}, ${String(fraction * 100)}%: ${part} ${color} sobre ${background}`,
          ).toBeGreaterThanOrEqual(3);
        }
      }
    }

    /**
     * Quantas animações o cabeçalho tem em andamento (a que terminou e segura o último quadro não conta). As do corpo da
     * tela, ligadas à rolagem, não acabam nunca e ficam de fora.
     */
    const headerAnimations = (page: Page): Promise<number> =>
      page.evaluate(() => {
        const animations = document.querySelector('header')?.getAnimations({ subtree: true }) ?? [];
        return animations.filter((animation) => animation.playState !== 'finished').length;
      });

    /** O painel aberto e parado, sem nenhuma animação em andamento. */
    async function openAndSettle(page: Page): Promise<Parts> {
      const found = await openPanel(page);
      await expect.poll(() => headerAnimations(page)).toBe(0);
      return found;
    }

    /** Para a abertura do painel assim que ela começa, e nenhuma outra animação da página. */
    async function freezePanelOpening(page: Page): Promise<void> {
      await page.evaluate(() => {
        document.addEventListener(
          'animationstart',
          ({ target, animationName }) => {
            if (!(target instanceof Element) || target.id !== 'rf-account-panel' || animationName !== 'rf-open') return;
            for (const animation of target.getAnimations()) {
              if (animation instanceof CSSAnimation && animation.animationName === 'rf-open') animation.pause();
            }
          },
          true,
        );
      });
    }

    test('o painel abre crescendo a partir do canto superior direito (T-441)', async ({ page }) => {
      // Arrange
      const { account, panel } = await openAbout(page);
      await screenTransitionEnded(page);
      await freezePanelOpening(page);

      // Act
      await account.click();
      await expect(panel).toBeVisible();
      await expect.poll(() => listAnimations(page)).toContain('animação rf-open paused');
      const start = await panel.evaluate((element) => {
        for (const animation of element.getAnimations()) animation.currentTime = 0;
        const style = getComputedStyle(element);
        return {
          opacity: style.opacity,
          scale: new DOMMatrix(style.transform).a,
          origin: style.transformOrigin,
          duration: style.animationDuration,
          corner: `${String((element as HTMLElement).offsetWidth)}px 0px`,
        };
      });

      // Assert
      expect(start.opacity).toBe('0');
      expect(start.scale).toBeCloseTo(Number(await resolved(page, 'opacity', 'var(--motion-open-scale)')), 5);
      expect(start.origin).toBe(start.corner);
      expect(start.duration).toBe(await resolved(page, 'animation-duration', 'var(--duration-fast)'));
    });

    test('na ida e na volta, texto e ícone nunca ficam da cor do fundo, e o ícone anda (T-441)', async ({ page }) => {
      // Arrange
      const { signOut } = await openAndSettle(page);
      await freezeTransitions(page);
      const icon = signOut.locator('svg');
      const shift = (): Promise<number> =>
        icon.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).e);

      // Act / Assert: ida
      await signOut.hover();
      await expectReadableAlongTheWay(page, signOut, 'ida');
      expect(await lookOf(signOut)).toEqual(await filledLook(page));
      expect(await shift(), 'o ícone anda um passo para a direita').toBe(
        parseFloat(await resolved(page, 'inline-size', 'var(--space-1)')),
      );

      // Act / Assert: volta
      await finishTransitions(page);
      await page.mouse.move(0, 700);
      await expectReadableAlongTheWay(page, signOut, 'volta');
      expect(await lookOf(signOut)).toEqual(await restLook(page));
      expect(await shift()).toBe(0);
    });

    test('ao começar o carregamento com o mouse em cima, texto e ícone continuam legíveis (T-441)', async ({
      page,
      context,
    }) => {
      // Arrange
      await context.route('**/api/auth/logout', () => undefined);
      const { signOut } = await openAndSettle(page);
      await signOut.hover();
      await expect.poll(() => headerAnimations(page)).toBe(0);
      await freezeTransitions(page);

      // Act: o clique do próprio elemento, com o ponteiro parado em cima.
      await signOut.evaluate((element) => {
        (element as HTMLButtonElement).click();
      });
      await expect(signOut).toHaveAttribute('aria-disabled', 'true');

      // Assert
      await expectReadableAlongTheWay(page, signOut, 'carregando');
      expect(await lookOf(signOut)).toEqual(await restLook(page));
    });
  });
});

test.describe('painel "Conta": acessibilidade (T-442)', () => {
  for (const width of [1280, 390] as const) {
    test(`em ${String(width)} px, sem violação do axe com o painel aberto, sem e com o erro da saída (T-442)`, async ({
      page,
      context,
    }) => {
      // Arrange
      await refuseSignOut(context);
      const { signOut } = await openPanel(page, width);

      // Assert: aberto
      await expectNoViolations(page);

      // Act
      await signOut.click();
      await expect(page.getByRole('banner').getByRole('alert')).toBeVisible();

      // Assert: com o erro
      await expectNoViolations(page);
    });
  }

  test.describe('em cores forçadas', () => {
    test.use({ forcedColors: 'active' });

    test('sem violação do axe, sem o fundo que atravessa, com o ícone na cor do texto e com o anel de foco (T-442)', async ({
      page,
    }) => {
      // Arrange
      const { account, signOut } = await openPanel(page);
      const colors = (): Promise<string[]> =>
        signOut.evaluate((element) => [
          getComputedStyle(element).color,
          getComputedStyle(element.querySelector('svg') as SVGElement).color,
        ]);
      const fill = (): Promise<string> => signOut.evaluate((element) => getComputedStyle(element, '::before').content);

      // Assert: repouso. Só o cabeçalho, onde o painel está: o que há no corpo da tela não é deste painel.
      await expectNoViolations(page, 'header');
      expect(await fill()).toBe('none');
      const [text, icon] = await colors();
      expect(icon, 'o ícone na cor do sistema, como o texto').toBe(text);

      // Act / Assert: hover
      await signOut.hover();
      const [hoverText, hoverIcon] = await colors();
      expect(hoverIcon).toBe(hoverText);
      expect(hoverText).toBe(text);
      expect(await fill()).toBe('none');

      // Act / Assert: foco pelo teclado
      await account.focus();
      await tabToSignOut(page);
      await expect(signOut).toBeFocused();
      expect(await styleOf(signOut, 'outline-style')).toBe('solid');
      expect(await styleOf(signOut, 'outline-width')).toBe(
        await resolved(page, 'inline-size', 'var(--focus-ring-width)'),
      );
      const [focusText, focusIcon] = await colors();
      expect(focusIcon).toBe(focusText);
      await expectNoViolations(page, 'header');
    });
  });
});
