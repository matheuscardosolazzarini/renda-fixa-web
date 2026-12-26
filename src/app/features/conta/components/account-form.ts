import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { form, validate } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { focusAfterRender } from '../../../core/layout/focus-after-render';
import { firstSegment } from '../../../core/session/route-access';
import { Session } from '../../../core/session/session';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { RfField, RfFieldAction, RfFieldControl } from '../../../shared/ui/rf-field/rf-field';
import { RfNotice } from '../../../shared/ui/rf-notice/rf-notice';
import {
  ENTRY_FIELDS,
  EntryFailure,
  entryFailure,
  EntryField,
  EntryMode,
  SIGN_IN_UNAVAILABLE_MESSAGE,
} from '../data/entry-failure';
import { TypedEmail } from '../data/typed-email';

const SLOW_AFTER_MS = 15_000;
/** Do cadastro; entrar só exige a senha preenchida, porque a regra pode mudar. */
const PASSWORD_MIN = 15;
const PASSWORD_MAX = 128;

/**
 * O formulário de entrar e de criar conta: os dois campos, os avisos e o link para a outra tela. Depois de entrar ele
 * não navega: quem leva a aba é a porta da sessão (`core/layout/session-door.ts`).
 */
@Component({
  selector: 'rf-account-form',
  imports: [RfButton, RfField, RfFieldAction, RfFieldControl, RfNotice, RouterLink],
  templateUrl: './account-form.html',
  styleUrl: './account-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:pagehide)': 'onPageHide($event)' },
})
export class AccountForm {
  readonly mode = input.required<EntryMode>();

  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly typedEmail = inject(TypedEmail);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly failureNotice = viewChild<RfNotice>('failureNotice');
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });

  private readonly model = signal({ email: this.typedEmail.take(), password: '' });
  private readonly attempted = signal(false);
  private readonly sending = signal(false);
  private slowTimer: ReturnType<typeof setTimeout> | undefined;
  private destroyed = false;

  protected readonly supported = this.session.supported;
  protected readonly elsewhere = this.session.signedInElsewhere;
  protected readonly values = this.model.asReadonly();
  protected readonly failure = signal<EntryFailure | null>(null);
  protected readonly slow = signal(false);
  protected readonly revealed = signal(false);
  protected readonly continuing = signal(false);
  /** Com a sessão aberta, a tela está de saída: nada mais é enviado. */
  protected readonly busy = computed(() => this.sending() || this.session.status() === 'active');
  protected readonly signUp = computed(() => this.mode() === 'sign-up');
  /** O endereço de volta acompanha a pessoa entre as duas telas. */
  protected readonly returnParams = computed(() => {
    const voltar = this.query().get('voltar');
    return voltar === null ? null : { voltar };
  });

  private readonly accountForm = form(this.model, (path) => {
    validate(path.email, ({ value }) => {
      const message = this.failure()?.fields.email ?? (value().trim() === '' ? 'Digite o seu e-mail.' : null);
      return message === null ? undefined : { kind: 'email', message };
    });
    validate(path.password, ({ value }) => {
      const message = this.failure()?.fields.password ?? this.passwordProblem(value());
      return message === null ? undefined : { kind: 'password', message };
    });
  });

  constructor() {
    const release = this.session.holdEntryWhile(() => this.model().email !== '' || this.model().password !== '');
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      clearTimeout(this.slowTimer);
      release();
      this.handOverEmail();
    });
    // A outra aba saiu: o aviso some com o botão, e o foco que estava nele não pode cair no corpo da página. Roda antes de
    // o aviso sair da tela.
    effect(() => {
      if (!this.elsewhere() && this.document.activeElement?.closest('[data-rf-elsewhere]')) this.focusField('email');
    });
    effect(() => {
      const notice = this.failureNotice();
      if (notice && this.failure()?.notice) notice.focus();
    });
  }

  protected error(field: EntryField): string | null {
    // Só depois de tentar enviar: um erro ao sair do campo empurraria o link em que a pessoa está clicando.
    return this.attempted() ? (this.accountForm[field]().errors()[0]?.message ?? null) : null;
  }

  protected type(field: EntryField, event: Event): void {
    const { value } = event.target as HTMLInputElement;
    this.model.update((model) => ({ ...model, [field]: value }));
    // O erro do serviço vale para o que foi enviado.
    this.failure.update((failure) => {
      if (failure?.fields[field] === undefined) return failure;
      return {
        ...failure,
        fields: { ...failure.fields, [field]: undefined },
        emailTaken: failure.emailTaken && field !== 'email',
      };
    });
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy() || !this.supported) return;
    this.readFields(event.target as HTMLFormElement);
    this.revealed.set(false);
    this.failure.set(null);
    this.attempted.set(true);
    if (this.accountForm().invalid()) {
      this.focusFirstError();
      return;
    }

    this.sending.set(true);
    this.slowTimer = setTimeout(() => {
      this.slow.set(true);
    }, SLOW_AFTER_MS);
    const credentials = this.model();
    const outcome = await (this.signUp() ? this.session.register(credentials) : this.session.signIn(credentials));
    clearTimeout(this.slowTimer);
    this.slow.set(false);
    this.sending.set(false);
    if (this.destroyed) return;

    if (outcome.kind === 'entered') {
      // Antes de apagar: senão o campo vazio apareceria com erro enquanto a tela não sai.
      this.attempted.set(false);
      this.model.update((model) => ({ ...model, password: '' }));
      return;
    }
    // A página guardada no meio do envio desliga a marca: a recusa que chega depois ainda marca o campo.
    this.attempted.set(true);
    this.failure.set(entryFailure(this.mode(), outcome.kind === 'not-sent' ? 'not-sent' : outcome.error));
    this.focusFirstError();
  }

  /**
   * Uma página guardada no cache do "Voltar" leva o que está nos campos: a senha sai, e direto no DOM, porque o
   * navegador pode guardar a página antes da próxima renderização. O e-mail fica.
   */
  protected onPageHide(event: PageTransitionEvent): void {
    const password = this.host.querySelector<HTMLInputElement>('input[name="password"]');
    if (!event.persisted || password === null) return;
    password.value = '';
    password.type = 'password';
    this.attempted.set(false);
    this.revealed.set(false);
    this.model.update((model) => ({ ...model, password: '' }));
  }

  /** "Continuar": outra aba já entrou, e a pessoa aceita deixar o que digitou. */
  protected async proceed(): Promise<void> {
    if (this.continuing()) return;
    this.continuing.set(true);
    this.failure.set(null);
    const outcome = await this.session.renew();
    this.continuing.set(false);
    if (this.destroyed) return;
    if (outcome === 'failed') {
      this.failure.set({ fields: {}, notice: SIGN_IN_UNAVAILABLE_MESSAGE, offerSignIn: false, emailTaken: false });
    } else if (outcome === 'ended') {
      // O aviso some com o botão: o foco não pode cair no corpo da página.
      this.focusField('email');
    }
  }

  private passwordProblem(password: string): string | null {
    if (password === '') return 'Digite a sua senha.';
    if (!this.signUp()) return null;
    // Por ponto de código, como o serviço: um emoji conta um, e não dois.
    const length = Array.from(password).length;
    if (length < PASSWORD_MIN) return `A senha precisa ter pelo menos ${String(PASSWORD_MIN)} caracteres.`;
    return length > PASSWORD_MAX ? `A senha pode ter no máximo ${String(PASSWORD_MAX)} caracteres.` : null;
  }

  /** Um gerenciador de senhas pode escrever no campo sem disparar `input`: vale o que está no formulário. */
  private readFields(element: HTMLFormElement): void {
    const read = (name: EntryField): string => (element.elements.namedItem(name) as HTMLInputElement).value;
    this.model.set({ email: read('email'), password: read('password') });
  }

  private focusFirstError(): void {
    const field = ENTRY_FIELDS.find((name) => this.accountForm[name]().invalid());
    if (field) this.focusField(field);
  }

  private focusField(field: EntryField): void {
    focusAfterRender(this.document, this.injector, () => {
      this.host.querySelector<HTMLElement>(`input[name="${field}"]`)?.focus();
    });
  }

  /** Só entre as duas telas de conta: indo para outro lugar, o e-mail não fica guardado. */
  private handOverEmail(): void {
    const next = this.router.currentNavigation()?.extractedUrl;
    const segment = next && firstSegment(next);
    if (segment === 'entrar' || segment === 'criar-conta') {
      this.typedEmail.leave(this.model().email);
    }
  }
}
