import { TestBed } from '@angular/core/testing';
import { RfMotionFoundation } from './motion-foundation';

const SAMPLES = [
  'enter',
  'scroll-reveal',
  'grow-y',
  'grow-x',
  'draw-line',
  'shimmer',
  'press',
  'pulse-primary',
  'pulse-secondary',
];

describe('RfMotionFoundation', () => {
  async function render(): Promise<{ root: HTMLElement; again: () => Promise<void> }> {
    const fixture = TestBed.createComponent(RfMotionFoundation);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    return {
      root,
      again: async () => {
        root.querySelector<HTMLButtonElement>('button[data-action="replay"]')?.click();
        await fixture.whenStable();
      },
    };
  }

  it('mostra uma amostra de cada animação do catálogo, na ordem do catálogo', async () => {
    // Arrange e Act
    const { root } = await render();

    // Assert
    const found = Array.from(root.querySelectorAll('[data-sample]')).map((element) =>
      element.getAttribute('data-sample'),
    );
    expect(found).toEqual(SAMPLES);
  });

  it('dá a cada amostra um título e o nome do mixin que a produz', async () => {
    // Arrange e Act
    const { root } = await render();

    // Assert
    for (const sample of Array.from(root.querySelectorAll('[data-sample]'))) {
      expect(sample.querySelector('h2')?.textContent.trim()).not.toBe('');
      expect(sample.querySelector('.motion__code')?.textContent).toMatch(/^motion\./);
    }
  });

  it('o desenho da linha tem pathLength="1" e nenhuma cor em atributo', async () => {
    // Arrange e Act
    const { root } = await render();

    // Assert
    const path = root.querySelector('[data-sample="draw-line"] path');
    expect(path?.getAttribute('pathLength')).toBe('1');
    expect(root.querySelector('[fill], [stroke], [style]')).toBeNull();
  });

  it('as amostras de pulso já nascem com data-pulsing para disparar o pulso', async () => {
    // Arrange e Act
    const { root } = await render();

    // Assert
    expect(root.querySelector('[data-sample="pulse-primary"] [data-pulsing]')).not.toBeNull();
    expect(root.querySelector('[data-sample="pulse-secondary"] [data-pulsing]')).not.toBeNull();
  });

  it('"Repetir" recria as amostras para as animações rodarem de novo', async () => {
    // Arrange
    const { root, again } = await render();
    const before = root.querySelector('[data-sample="enter"] .motion__box');

    // Act
    await again();

    // Assert
    const after = root.querySelector('[data-sample="enter"] .motion__box');
    expect(after).not.toBe(before);
    expect(root.querySelectorAll('[data-sample]')).toHaveLength(SAMPLES.length);
  });
});
