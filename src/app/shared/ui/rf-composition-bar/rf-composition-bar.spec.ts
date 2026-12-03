import { inputBinding } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RfCompositionBar, type CompositionSegment } from './rf-composition-bar';

const NBSP = ' ';
const MINUS = '−';

// Investimento típico do T-47: 48.200 colocados, 3.713,12 que ficaram, 512,88 de imposto e IOF zerado (somam o bruto).
const typical: CompositionSegment[] = [
  { kind: 'invested', label: 'Você colocou', amount: 48200 },
  { kind: 'net-yield', label: 'Ficou para você', amount: 3713.12 },
  { kind: 'tax', label: 'Imposto de Renda', amount: 512.88 },
  { kind: 'iof', label: 'IOF', amount: 0 },
];

interface RenderOptions {
  total: number;
  segments: CompositionSegment[];
  label?: string;
  approximate?: boolean;
}

describe('RfCompositionBar', () => {
  async function render(options: RenderOptions): Promise<HTMLElement> {
    const bindings = [
      inputBinding('total', () => options.total),
      inputBinding('segments', () => options.segments),
      ...(options.label === undefined ? [] : [inputBinding('label', () => options.label)]),
      ...(options.approximate === undefined ? [] : [inputBinding('approximate', () => options.approximate)]),
    ];
    const fixture = TestBed.createComponent(RfCompositionBar, { bindings });
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const drawn = (root: HTMLElement): HTMLElement[] =>
    Array.from(root.querySelectorAll<HTMLElement>('svg rect[data-kind]'));

  function legendValue(root: HTMLElement, label: string): HTMLElement {
    const term = Array.from(root.querySelectorAll('dt')).find((dt) => dt.textContent.trim() === label);
    const value = term?.nextElementSibling;
    if (!(value instanceof HTMLElement) || value.tagName !== 'DD') {
      throw new Error(`sem valor na legenda para ${label}`);
    }
    return value;
  }

  const percent = (element: Element, attribute: string): number =>
    Number.parseFloat(element.getAttribute(attribute) ?? 'NaN');

  it('com total 52426 desenha três retângulos, o primeiro com a largura 48200/52426 e o segundo começando onde ele termina (T-47)', async () => {
    // Arrange e Act
    const root = await render({ total: 52426, segments: typical });

    // Assert
    const rects = drawn(root);
    expect(rects.map((rect) => rect.dataset['kind'])).toEqual(['invested', 'net-yield', 'tax']);
    expect(percent(rects[0], 'x')).toBe(0);
    expect(percent(rects[0], 'width')).toBeCloseTo((48200 / 52426) * 100, 8);
    expect(percent(rects[1], 'x')).toBeCloseTo(percent(rects[0], 'width'), 8);
    expect(percent(rects[1], 'width')).toBeCloseTo((3713.12 / 52426) * 100, 8);
    expect(percent(rects[2], 'x')).toBeCloseTo(percent(rects[1], 'x') + percent(rects[1], 'width'), 8);
    expect(rects[0].getAttribute('width')).toMatch(/%$/);
  });

  it('não desenha o segmento de amount zero e o mantém na legenda como R$ 0,00 sem sinal, em tom apagado (T-48)', async () => {
    // Arrange e Act
    const root = await render({ total: 52426, segments: typical });

    // Assert
    expect(root.querySelector('svg rect[data-kind="iof"]')).toBeNull();
    const iof = legendValue(root, 'IOF');
    expect(iof.textContent.trim()).toBe(`R$${NBSP}0,00`);
    expect(iof.querySelector('.rf-composition-bar__sign')).toBeNull();
    expect(iof.classList).toContain('rf-composition-bar__value--zero');
  });

  it('com total zero desenha só o trilho, sem erro e sem números inválidos (T-49)', async () => {
    // Arrange e Act
    const root = await render({ total: 0, segments: typical });

    // Assert
    expect(drawn(root)).toHaveLength(0);
    expect(root.querySelectorAll('svg rect')).toHaveLength(1);
    expect(root.querySelector('svg .rf-composition-bar__track')).not.toBeNull();
    expect(root.innerHTML).not.toMatch(/NaN|Infinity/);
    expect(root.querySelectorAll('dd')).toHaveLength(4);
  });

  it('com total negativo também desenha só o trilho', async () => {
    // Arrange e Act
    const root = await render({ total: -10, segments: typical });

    // Assert
    expect(drawn(root)).toHaveLength(0);
    expect(root.innerHTML).not.toMatch(/NaN|Infinity/);
  });

  it('monta a legenda em uma <dl> com "+ R$ 3.713,12" no que ficou e "− R$ 512,88" no imposto, com o sinal U+2212 (T-50)', async () => {
    // Arrange e Act
    const root = await render({ total: 52426, segments: typical });

    // Assert
    expect(root.querySelector('dl')).not.toBeNull();
    expect(legendValue(root, 'Ficou para você').textContent.trim()).toBe(`+${NBSP}R$${NBSP}3.713,12`);
    expect(legendValue(root, 'Imposto de Renda').textContent.trim()).toBe(`${MINUS}${NBSP}R$${NBSP}512,88`);
    expect(legendValue(root, 'Você colocou').textContent.trim()).toBe(`R$${NBSP}48.200,00`);
    expect(legendValue(root, 'Ficou para você').classList).toContain('rf-composition-bar__value--positive');
    expect(legendValue(root, 'Imposto de Renda').classList).toContain('rf-composition-bar__value--negative');
  });

  it('o sinal do imposto e do IOF é U+2212 e o espaço depois dele é U+00A0, antes do "R$" (code points, DESIGN §4.3)', async () => {
    // Arrange
    const segments: CompositionSegment[] = [
      { kind: 'invested', label: 'Você colocou', amount: 1000 },
      { kind: 'net-yield', label: 'Ficou para você', amount: 80 },
      { kind: 'tax', label: 'Imposto de Renda', amount: 12 },
      { kind: 'iof', label: 'IOF', amount: 8 },
    ];

    // Act
    const root = await render({ total: 1100, segments });

    // Assert
    const points = (label: string): (number | undefined)[] =>
      Array.from(legendValue(root, label).textContent.trim(), (char) => char.codePointAt(0)).slice(0, 5);
    expect(points('Imposto de Renda')).toEqual([0x2212, 0xa0, 0x52, 0x24, 0xa0]);
    expect(points('IOF')).toEqual([0x2212, 0xa0, 0x52, 0x24, 0xa0]);
    expect(points('Ficou para você')).toEqual([0x2b, 0xa0, 0x52, 0x24, 0xa0]);
  });

  it('deixa uma quebra permitida só depois do "R$" no valor da legenda, sem mudar o texto (valor nunca se parte no meio)', async () => {
    // Arrange e Act
    const root = await render({ total: 52426, segments: typical });

    // Assert
    const amount = legendValue(root, 'Imposto de Renda').querySelector('.rf-composition-bar__amount');
    expect(amount?.querySelectorAll('wbr')).toHaveLength(1);
    expect(amount?.textContent).toBe(`${NBSP}R$${NBSP}512,88`);
    expect(amount?.firstChild?.textContent).toBe(`${NBSP}R$${NBSP}`);
    expect(amount?.lastChild?.textContent).toBe('512,88');
  });

  it('usa o sinal U+2212 também no IOF', async () => {
    // Arrange
    const segments: CompositionSegment[] = [
      { kind: 'invested', label: 'Você colocou', amount: 1000 },
      { kind: 'iof', label: 'IOF', amount: 12.5 },
    ];

    // Act
    const root = await render({ total: 1012.5, segments });

    // Assert
    expect(legendValue(root, 'IOF').textContent.trim()).toBe(`${MINUS}${NBSP}R$${NBSP}12,50`);
  });

  it('põe o rótulo curto no aria-label do SVG, sem valores, e nenhum percentual no texto (T-51)', async () => {
    // Arrange e Act
    const root = await render({ total: 52426, segments: typical });

    // Assert
    const svg = root.querySelector('svg');
    expect(svg?.getAttribute('role')).toBe('img');
    expect(svg?.getAttribute('aria-label')).toBe('Composição do valor de hoje');
    expect(svg?.getAttribute('aria-label')).not.toMatch(/\d|%|R\$/);
    expect(root.textContent).not.toContain('%');
    expect(root.textContent).not.toContain('91');
    expect(svg?.textContent.trim()).toBe('');
  });

  it('aceita um rótulo curto próprio para o aria-label', async () => {
    // Arrange e Act
    const root = await render({ total: 100, segments: typical, label: 'Composição do valor no vencimento' });

    // Assert
    expect(root.querySelector('svg')?.getAttribute('aria-label')).toBe('Composição do valor no vencimento');
  });

  it('com net-yield negativo não desenha o segmento e mostra "−" com a classe de negativo na legenda (T-76)', async () => {
    // Arrange
    const segments: CompositionSegment[] = [
      { kind: 'invested', label: 'Você colocou', amount: 1000 },
      { kind: 'net-yield', label: 'Ficou para você', amount: -150.5 },
      { kind: 'tax', label: 'Imposto de Renda', amount: 0 },
    ];

    // Act
    const root = await render({ total: 849.5, segments });

    // Assert
    expect(drawn(root).map((rect) => rect.dataset['kind'])).toEqual(['invested']);
    const value = legendValue(root, 'Ficou para você');
    expect(value.textContent.trim()).toBe(`${MINUS}${NBSP}R$${NBSP}150,50`);
    expect(value.textContent).not.toContain('-');
    expect(value.classList).toContain('rf-composition-bar__value--negative');
    expect(value.classList).not.toContain('rf-composition-bar__value--positive');
  });

  it('com net-yield negativo, o marcador da legenda usa o tom do imposto; com positivo, o do rendimento', async () => {
    // Arrange
    const negative: CompositionSegment[] = [
      { kind: 'invested', label: 'Você colocou', amount: 1000 },
      { kind: 'net-yield', label: 'Ficou para você', amount: -150.5 },
    ];
    const positive: CompositionSegment[] = [
      { kind: 'invested', label: 'Você colocou', amount: 1000 },
      { kind: 'net-yield', label: 'Ficou para você', amount: 150.5 },
    ];

    // Act
    const negativeRoot = await render({ total: 849.5, segments: negative });
    const positiveRoot = await render({ total: 1150.5, segments: positive });

    // Assert
    const swatch = (root: HTMLElement): Element | null | undefined =>
      Array.from(root.querySelectorAll('dt'))
        .find((dt) => dt.textContent.trim() === 'Ficou para você')
        ?.querySelector('.rf-composition-bar__swatch');
    expect(swatch(negativeRoot)?.classList).toContain('rf-composition-bar__swatch--tax');
    expect(swatch(negativeRoot)?.classList).not.toContain('rf-composition-bar__swatch--net-yield');
    expect(swatch(positiveRoot)?.classList).toContain('rf-composition-bar__swatch--net-yield');
  });

  it('põe uma linha de separação sobre cada junção entre segmentos desenhados, sem tirar largura deles', async () => {
    // Arrange e Act
    const root = await render({ total: 52426, segments: typical });

    // Assert
    const gaps = Array.from(root.querySelectorAll('svg line.rf-composition-bar__gap'));
    const rects = drawn(root);
    expect(gaps).toHaveLength(2);
    expect(percent(gaps[0], 'x1')).toBeCloseTo(percent(rects[1], 'x'), 8);
    expect(percent(gaps[1], 'x1')).toBeCloseTo(percent(rects[2], 'x'), 8);
    expect(percent(rects[0], 'width')).toBeCloseTo((48200 / 52426) * 100, 8);
  });

  it('não normaliza quando as frações passam de 1: deixa o trilho recortar', async () => {
    // Arrange
    const segments: CompositionSegment[] = [
      { kind: 'invested', label: 'Você colocou', amount: 80 },
      { kind: 'net-yield', label: 'Ficou para você', amount: 60 },
    ];

    // Act
    const root = await render({ total: 100, segments });

    // Assert
    const rects = drawn(root);
    expect(percent(rects[0], 'width')).toBeCloseTo(80, 8);
    expect(percent(rects[1], 'x')).toBeCloseTo(80, 8);
    expect(percent(rects[1], 'width')).toBeCloseTo(60, 8);
  });

  it('pinta por classe, sem cor em atributo do SVG e sem viewBox escalado', async () => {
    // Arrange e Act
    const root = await render({ total: 52426, segments: typical });

    // Assert
    const svg = root.querySelector('svg');
    expect(svg?.hasAttribute('viewBox')).toBe(false);
    expect(root.querySelectorAll('svg [fill], svg [stroke], svg [style]')).toHaveLength(0);
    expect(drawn(root)[0].classList).toContain('rf-composition-bar__segment--invested');
    expect(drawn(root)[2].classList).toContain('rf-composition-bar__segment--tax');
  });

  it('nunca soma os amount: com segmentos que não somam o total, a largura segue só o amount e o total recebidos', async () => {
    // Arrange
    const segments: CompositionSegment[] = [{ kind: 'invested', label: 'Você colocou', amount: 25 }];

    // Act
    const root = await render({ total: 100, segments });

    // Assert
    expect(percent(drawn(root)[0], 'width')).toBeCloseTo(25, 8);
    expect(drawn(root)).toHaveLength(1);
  });

  describe('valor não finito (QA-W2-03)', () => {
    const NO_VALUE = '—';

    function emptyLegend(root: HTMLElement, label: string): HTMLElement {
      const value = legendValue(root, label);
      expect(value.querySelector('[aria-hidden="true"]')?.textContent.trim()).toBe(NO_VALUE);
      expect(value.querySelector('.cdk-visually-hidden')?.textContent.trim()).toBe('sem valor');
      return value;
    }

    it.each([
      ['NaN', Number.NaN],
      ['Infinity', Number.POSITIVE_INFINITY],
      ['-Infinity', Number.NEGATIVE_INFINITY],
    ])(
      'trata amount %s como sem valor, sem texto NaN ou ∞ e sem atributo inválido no SVG (QA-W2-03)',
      async (_name, bad) => {
        // Arrange
        const segments: CompositionSegment[] = [
          { kind: 'invested', label: 'A', amount: bad },
          { kind: 'net-yield', label: 'B', amount: 30 },
        ];

        // Act
        const root = await render({ total: 100, segments });

        // Assert
        expect(drawn(root).map((rect) => rect.dataset['kind'])).toEqual(['net-yield']);
        expect(root.innerHTML).not.toMatch(/NaN|Infinity|∞/);
        emptyLegend(root, 'A');
        expect(legendValue(root, 'B').textContent).toContain(`R$${NBSP}30,00`);
      },
    );

    it('o segmento sem valor não deixa sinal nem tom de dinheiro na legenda (QA-W2-03)', async () => {
      // Arrange e Act
      const root = await render({
        total: 100,
        segments: [{ kind: 'tax', label: 'Imposto de Renda', amount: Number.NaN }],
      });

      // Assert
      const value = emptyLegend(root, 'Imposto de Renda');
      expect(value.querySelector('.rf-composition-bar__sign')).toBeNull();
      expect(value.classList).toContain('rf-composition-bar__value--zero');
    });

    it('um amount não finito não desloca os segmentos seguintes (QA-W2-03)', async () => {
      // Arrange e Act
      const root = await render({
        total: 100,
        segments: [
          { kind: 'invested', label: 'A', amount: Number.NaN },
          { kind: 'net-yield', label: 'B', amount: 30 },
        ],
      });

      // Assert
      const [yieldRect] = drawn(root);
      expect(percent(yieldRect, 'x')).toBe(0);
      expect(percent(yieldRect, 'width')).toBeCloseTo(30, 8);
    });

    it.each([
      ['NaN', Number.NaN],
      ['Infinity', Number.POSITIVE_INFINITY],
    ])('com total %s desenha só o trilho, sem atributo inválido, e mantém a legenda (QA-W2-03)', async (_name, bad) => {
      // Arrange e Act
      const root = await render({ total: bad, segments: typical });

      // Assert
      expect(drawn(root)).toHaveLength(0);
      expect(root.querySelectorAll('svg rect')).toHaveLength(1);
      expect(root.querySelectorAll('svg line')).toHaveLength(0);
      expect(root.querySelector('svg')?.outerHTML).not.toMatch(/NaN|Infinity/);
      expect(root.querySelectorAll('dd')).toHaveLength(4);
      expect(legendValue(root, 'Você colocou').textContent).toContain(`R$${NBSP}48.200,00`);
    });
  });

  describe('approximate (CA-03, UI-09)', () => {
    it('põe "cerca de" antes do sinal nos valores da legenda, menos em "Você colocou"', async () => {
      // Arrange e Act
      const root = await render({ total: 52426, segments: typical, approximate: true });

      // Assert
      expect(legendValue(root, 'Você colocou').textContent).not.toContain('cerca de');
      expect(
        legendValue(root, 'Ficou para você')
          .textContent.replace(/[ \t\r\n]+/g, ' ')
          .trim(),
      ).toBe(`cerca de +${NBSP}R$${NBSP}3.713,12`);
      expect(
        legendValue(root, 'Imposto de Renda')
          .textContent.replace(/[ \t\r\n]+/g, ' ')
          .trim(),
      ).toBe(`cerca de ${MINUS}${NBSP}R$${NBSP}512,88`);
    });

    it('não põe "cerca de" num valor zero nem num valor ausente', async () => {
      // Arrange e Act
      const root = await render({
        total: 52426,
        segments: [...typical.slice(0, 3), { kind: 'iof', label: 'IOF', amount: Number.NaN }],
        approximate: true,
      });
      const zeroRoot = await render({
        total: 100,
        segments: [{ kind: 'iof', label: 'IOF', amount: 0 }],
        approximate: true,
      });

      // Assert
      expect(legendValue(root, 'IOF').textContent).not.toContain('cerca de');
      expect(legendValue(zeroRoot, 'IOF').textContent).not.toContain('cerca de');
    });

    it('sem approximate a legenda não leva "cerca de"', async () => {
      // Arrange e Act
      const root = await render({ total: 52426, segments: typical });

      // Assert
      expect(root.textContent).not.toContain('cerca de');
    });

    it('lê "cerca de" na legenda antes do valor, uma só vez', async () => {
      // Arrange e Act
      const root = await render({ total: 52426, segments: typical, approximate: true });

      // Assert
      const value = legendValue(root, 'Ficou para você');
      expect(value.textContent.match(/cerca de/g)).toHaveLength(1);
      expect(value.querySelector('.rf-composition-bar__approximate')).not.toBeNull();
    });
  });
});
