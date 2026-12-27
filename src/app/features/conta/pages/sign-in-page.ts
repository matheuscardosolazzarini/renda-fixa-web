import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { InterruptedForm } from '../../../core/session/interrupted-form';
import { signInNotice } from '../../../core/session/interrupted-texts';
import { Session } from '../../../core/session/session';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import { AccountForm } from '../components/account-form';

/**
 * `/entrar`. O aviso do alto diz como acabou a sessão desta aba e o que houve com o formulário: vem da memória, nunca
 * do histórico, que sobrevive à recarga. Numa aba que nunca esteve dentro não há aviso.
 */
@Component({
  selector: 'rf-sign-in-page',
  imports: [AccountForm, RfNotice],
  template: `
    <h1>Entre na sua conta</h1>
    <!-- Ramos separados: o prazo vencido nasce como um aviso novo, e por isso é anunciado. -->
    @if (expired()) {
      <rf-notice announce>{{ sessionNotice() }}</rf-notice>
    } @else if (sessionNotice(); as notice) {
      <rf-notice announce>{{ notice }}</rf-notice>
    }
    <rf-account-form mode="sign-in" />
  `,
  styleUrl: './account-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignInPage {
  private readonly session = inject(Session);
  private readonly interrupted = inject(InterruptedForm);

  protected readonly sessionNotice = computed(() => signInNotice(this.session.lastEnd(), this.interrupted.report()));
  protected readonly expired = computed(
    () => this.session.lastEnd() !== null && this.interrupted.report()?.kind === 'expired',
  );
}
