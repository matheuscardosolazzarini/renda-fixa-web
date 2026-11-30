import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RfButton } from '../rf-button/rf-button';
import { RfSkeleton } from '../rf-skeleton/rf-skeleton';

/**
 * Página de fundamentos "Movimento": uma amostra de cada animação do catálogo (`src/styles/_motion.scss`). Com
 * `prefers-reduced-motion: reduce` as amostras ficam no estado de repouso, sem animação.
 */
@Component({
  selector: 'rf-motion-foundation',
  imports: [RfButton, RfSkeleton],
  templateUrl: './motion-foundation.html',
  styleUrl: './motion-foundation.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RfMotionFoundation {
  private readonly run = signal(0);

  // O `@for` recria as amostras quando a chave muda, e as animações de entrada rodam de novo.
  protected readonly runs = computed(() => [this.run()]);

  protected readonly orders: readonly number[] = [0, 1, 2];
  protected readonly bars: readonly number[] = [1, 2, 3, 4, 5];

  protected replay(): void {
    this.run.update((current) => current + 1);
  }
}
