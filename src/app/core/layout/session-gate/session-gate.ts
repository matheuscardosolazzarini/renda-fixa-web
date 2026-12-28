import { afterNextRender, ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { RfSkeleton } from '../../../shared/ui/rf-skeleton/rf-skeleton';
import { RouteFocus } from '../route-focus';
import { SavedNotice } from '../saved-notice/saved-notice';
import { SessionDoor } from '../session-door';

/** O que aparece no lugar da página enquanto a sessão é conferida, e quando não deu para conferir. */
@Component({
  selector: 'rf-session-gate',
  imports: [RfButton, RfNotice, RfSkeleton, SavedNotice],
  templateUrl: './session-gate.html',
  styleUrl: './session-gate.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Sem `aria-busy`: o NVDA descarta uma região viva que esteja dentro dele.
  host: { class: 'rf-session-gate' },
})
export class SessionGate {
  protected readonly door = inject(SessionDoor);

  constructor() {
    const routeFocus = inject(RouteFocus);
    // A navegação terminou antes de este pedaço chegar: o foco que ela daria ao `<h1>` é daqui.
    afterNextRender(() => {
      routeFocus.claimMissedHeading();
    });
  }
}
