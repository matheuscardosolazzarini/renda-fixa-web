import { Component, input, inputBinding } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RfSkeleton, type SkeletonShape } from './rf-skeleton';

@Component({
  selector: 'rf-test-host',
  imports: [RfSkeleton],
  template: `<rf-skeleton [shape]="shape()" />`,
})
class TestHost {
  readonly shape = input.required<SkeletonShape>();
}

@Component({ selector: 'rf-default-host', imports: [RfSkeleton], template: `<rf-skeleton />` })
class DefaultHost {}

describe('RfSkeleton', () => {
  async function render(shape?: SkeletonShape): Promise<HTMLElement> {
    const fixture = shape
      ? TestBed.createComponent(TestHost, { bindings: [inputBinding('shape', () => shape)] })
      : TestBed.createComponent(DefaultHost);
    await fixture.whenStable();
    const found = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('rf-skeleton');
    if (!found) {
      throw new Error('rf-skeleton não renderizou');
    }
    return found;
  }

  it.each<SkeletonShape>(['line', 'block', 'card'])(
    'renderiza o formato %s com aria-hidden="true" (T-38)',
    async (shape) => {
      // Arrange e Act
      const skeleton = await render(shape);

      // Assert
      expect(skeleton.getAttribute('aria-hidden')).toBe('true');
      expect(skeleton.classList).toContain(`rf-skeleton--${shape}`);
      expect(skeleton.classList).toHaveLength(2);
    },
  );

  it('usa a linha como formato padrão', async () => {
    // Arrange e Act
    const skeleton = await render();

    // Assert
    expect(skeleton.classList).toContain('rf-skeleton--line');
  });

  it('não tem texto nem elemento focável, só a forma', async () => {
    // Arrange e Act
    const skeleton = await render('card');

    // Assert
    expect(skeleton.textContent.trim()).toBe('');
    expect(skeleton.querySelector('button, a, input, [tabindex]')).toBeNull();
  });
});
