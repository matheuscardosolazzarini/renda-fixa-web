import { DOCUMENT } from '@angular/common';
import { DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { toApiError } from '../http/api-error';
import { EntryDestination } from './entry-destination';
import { Session, SessionEnd, SessionWrite } from './session';
import { SESSION_CLOCK } from './session-clock';

/** As três telas que escrevem o que a pessoa digita. */
export type FormScreen = 'create-investment' | 'edit-investment' | 'create-deposit';

/** Só o que a pessoa digitou ou escolheu, nunca dado lido da API. */
export type TypedValues = Readonly<Record<string, string | boolean>>;

/** O que uma tela aberta tem a entregar quando a sessão acaba. */
export interface FormContent {
  screen: FormScreen;
  /** O investimento da tela (o editado, ou o do depósito), ou vazio. */
  target: string;
  /** O endereço desta tela, para voltar. */
  url: string;
  /** `null` quando nada foi digitado. */
  values: TypedValues | null;
  /** O investimento do cadastro já foi salvo: volta-se ao depósito dele, nunca ao cadastro, que o duplicaria. */
  investmentSaved?: boolean;
}

export interface RecoveredForm {
  values: TypedValues;
  /** Um envio anterior ficou sem resposta: pode ter sido gravado. */
  unanswered: boolean;
  investmentSaved: boolean;
}

export interface FormRecord {
  screen: FormScreen;
  unanswered: boolean;
  /** Só quando o investimento do cadastro já foi salvo: a tela de entrada tem de dizer isso (decisão 12). */
  investmentSaved?: true;
}

/** O que a tela de entrada tem a dizer sobre o formulário: guardado, descartado ou vencido. */
export type InterruptedReport =
  | (FormRecord & {
      kind: 'held' | 'discarded' | 'expired';
      /** Descartado por uma saída em outra aba quando esta já estava fora: o fim dela continua sendo o anterior. */
      signedOut?: true;
    })
  | null;

export interface OpenForm {
  /** O que ficou guardado para esta tela e esta conta. Entregue uma vez só. */
  recover(screen: FormScreen, target: string): RecoveredForm | null;
  /** Uma escrita desta tela: lembra se ficou sem resposta. Nada é reenviado. */
  send<T>(screen: FormScreen, method: string, url: string, write: () => Promise<T>): Promise<T>;
  /** Tudo salvo: não há o que guardar, e quem voltar vai a `url`, e não ao formulário vazio. */
  saved(url: string): void;
}

export const KEEP_FORM_MS = 30 * 60 * 1000;
/** O que indica que a pessoa voltou à aba. */
const RETURN_EVENTS = ['visibilitychange', 'focusin', 'input'] as const;

interface Sending {
  screen: FormScreen;
  method: string;
  url: string;
}

function toRecord({ screen, investmentSaved }: FormContent, unanswered: boolean): FormRecord {
  return investmentSaved ? { screen, unanswered, investmentSaved } : { screen, unanswered };
}

/** O formulário de uma tela aberta. */
class Tracker implements OpenForm {
  private readonly unanswered = new Set<FormScreen>();
  private sending: Sending | null = null;
  private savedUrl: string | null = null;

  constructor(
    private readonly read: () => FormContent,
    private readonly take: (screen: FormScreen, target: string) => RecoveredForm | null,
  ) {}

  recover(screen: FormScreen, target: string): RecoveredForm | null {
    const recovered = this.take(screen, target);
    if (recovered?.unanswered) this.unanswered.add(screen);
    return recovered;
  }

  async send<T>(screen: FormScreen, method: string, url: string, write: () => Promise<T>): Promise<T> {
    this.sending = { screen, method, url };
    try {
      // Se a sessão acabar, o pedido nunca responde, e `sending` continua aqui para dizer que havia um envio.
      const result = await write();
      this.sending = null;
      return result;
    } catch (error: unknown) {
      this.sending = null;
      if (toApiError(error).connection) this.unanswered.add(screen);
      throw error;
    }
  }

  saved(url: string): void {
    this.savedUrl = url;
  }

  /** O que a tela tem agora, e se algum envio dela pode ter sido gravado sem que se saiba. */
  capture(write: SessionWrite | null): { content: FormContent; unanswered: boolean } | { savedUrl: string } {
    if (this.savedUrl !== null) return { savedUrl: this.savedUrl };
    const content = this.read();
    const sending = this.sending;
    // Recusado com 401 não gravou nada. A escrita registrada só vale se for a mesma desta tela.
    const pending =
      sending?.screen === content.screen &&
      !(write?.outcome === 'refused' && write.method === sending.method && write.url === sending.url);
    return { content, unanswered: pending || this.unanswered.has(content.screen) };
  }
}

interface Held {
  userId: string;
  since: number;
  content: FormContent & { values: TypedValues | null };
  unanswered: boolean;
}

/**
 * O formulário interrompido (decisão 3 da spec da W8, UI-16): quando a sessão se perde, o que a pessoa digitou fica na
 * memória da aba por 30 minutos e volta só à mesma conta, na mesma tela, uma vez. Saída, outra conta, prazo e recarga o
 * descartam. Nada é enviado daqui.
 */
@Injectable({ providedIn: 'root' })
export class InterruptedForm {
  private readonly session = inject(Session);
  private readonly destination = inject(EntryDestination);
  private readonly clock = inject(SESSION_CLOCK);

  private readonly reportState = signal<InterruptedReport>(null);
  private current: Tracker | null = null;
  private held: Held | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private switchNote: FormRecord | null = null;

  readonly report = this.reportState.asReadonly();

  constructor() {
    this.session.ended.pipe(takeUntilDestroyed()).subscribe((end) => {
      this.onSessionEnd(end);
    });
    this.session.signedOutElsewhere.pipe(takeUntilDestroyed()).subscribe((userId) => {
      this.onSignedOutElsewhere(userId);
    });
    effect(() => {
      const user = this.session.user();
      if (user === null) return;
      untracked(() => {
        if (this.held !== null && this.held.userId !== user.id) this.drop();
        this.reportState.set(null);
      });
    });
    // O temporizador para com a aba dormindo: o prazo é conferido pelo relógio na volta dela e quando a pessoa começa a
    // preencher, para o aviso sair na tela em que ela está.
    const document = inject(DOCUMENT);
    const check = (): void => {
      this.expireIfDue();
    };
    for (const type of RETURN_EVENTS) document.addEventListener(type, check);
    inject(DestroyRef).onDestroy(() => {
      for (const type of RETURN_EVENTS) document.removeEventListener(type, check);
      clearTimeout(this.timer);
    });
  }

  /** Chamado na construção de uma tela com formulário; `read` é lido quando a sessão acaba, antes de a tela sair. */
  open(read: () => FormContent): OpenForm {
    const tracker = new Tracker(read, (screen, target) => this.take(screen, target));
    this.current = tracker;
    inject(DestroyRef).onDestroy(() => {
      if (this.current === tracker) this.current = null;
    });
    return tracker;
  }

  /** O que a Início diz do formulário da conta anterior, na troca de conta. Uma vez. */
  takeSwitchNote(): FormRecord | null {
    const note = this.switchNote;
    this.switchNote = null;
    return note;
  }

  private take(screen: FormScreen, target: string): RecoveredForm | null {
    this.expireIfDue();
    const held = this.held;
    const user = this.session.user();
    if (held === null || user === null) return null;
    if (held.userId !== user.id) {
      this.drop();
      return null;
    }
    if (held.content.screen !== screen || held.content.target !== target) return null;
    this.drop();
    this.reportState.set(null);
    return {
      values: held.content.values ?? {},
      unanswered: held.unanswered,
      investmentSaved: held.content.investmentSaved === true,
    };
  }

  private onSessionEnd(end: SessionEnd): void {
    this.switchNote = null;
    // O que esperava era de outra conta: some sem aviso.
    if (this.held !== null && this.held.userId !== end.userId) this.drop();

    const captured = this.current?.capture(end.write) ?? null;
    let open: { content: FormContent; unanswered: boolean } | null = null;
    if (captured !== null && 'savedUrl' in captured) {
      if (end.reason === 'lost') this.destination.sendBackTo(captured.savedUrl);
    } else if (captured !== null) {
      const { content, unanswered } = captured;
      if (end.reason === 'lost' && content.investmentSaved) this.destination.sendBackTo(content.url);
      if (content.values !== null || unanswered) open = captured;
    }

    if (end.keepForm) {
      if (open !== null) this.hold({ userId: end.userId, since: this.clock.now(), ...open });
      this.reportState.set(this.held === null ? null : this.record('held', this.held));
      return;
    }

    const lost = open ?? this.held;
    this.drop();
    this.reportState.set(null);
    if (lost === null) return;
    const record = toRecord(lost.content, lost.unanswered);
    if (end.reason === 'switched') {
      this.switchNote = record;
    } else if (record.unanswered || record.investmentSaved || end.elsewhere || end.reason === 'lost') {
      // Saindo por vontade própria nesta aba, só precisa ser dito o envio sem resposta ou o investimento já salvo, que
      // a pessoa poderia cadastrar de novo.
      this.reportState.set({ kind: 'discarded', ...record });
    }
  }

  private onSignedOutElsewhere(userId: string): void {
    const held = this.held;
    if (held?.userId !== userId) return;
    this.drop();
    const record = toRecord(held.content, held.unanswered);
    // Só o texto do investimento salvo depende disto: o fim desta aba continua sendo o anterior, e não uma saída.
    this.reportState.set(
      record.investmentSaved ? { kind: 'discarded', ...record, signedOut: true } : { kind: 'discarded', ...record },
    );
  }

  private record(kind: 'held' | 'expired', { content, unanswered }: Held): InterruptedReport {
    return { kind, ...toRecord(content, unanswered) };
  }

  private hold(held: Held): void {
    this.drop();
    this.held = held;
    this.timer = setTimeout(() => {
      this.expire();
    }, KEEP_FORM_MS);
  }

  private drop(): void {
    clearTimeout(this.timer);
    this.held = null;
  }

  private expireIfDue(): void {
    if (this.held !== null && this.clock.now() - this.held.since >= KEEP_FORM_MS) this.expire();
  }

  private expire(): void {
    const held = this.held;
    if (held === null) return;
    this.drop();
    this.reportState.set(this.record('expired', held));
  }
}
