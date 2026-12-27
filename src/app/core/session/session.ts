import { HttpRequest } from '@angular/common/http';
import { computed, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, Observable, Subject } from 'rxjs';
import { ApiError, toApiError } from '../http/api-error';
import { AuthApi, AuthResponse, Credentials, SessionUser } from './auth-api';
import { SESSION_CHANNEL, SessionMessage } from './session-channel';
import { SESSION_CLOCK } from './session-clock';
import { LockedRun, PATIENCE_MS, SESSION_LOCKS, underSessionLock } from './session-lock';
import { isWalletUrl } from './wallet-url';

/** `resuming` (conferindo), `active` (dentro), `signed-out` (fora) e `unavailable` (não deu para saber). */
export type SessionStatus = 'resuming' | 'active' | 'signed-out' | 'unavailable';

/** `failed` é passageiro: a sessão não acabou. */
export type RenewalOutcome = 'renewed' | 'ended' | 'failed';

/** `not-sent`: a vez não chegou (outra aba com a trava, ou endereço sem contexto seguro), e nada foi enviado. */
export type EntryOutcome = { kind: 'entered' } | { kind: 'not-sent' } | { kind: 'failed'; error: ApiError };

export type SignOutOutcome = 'signed-out' | 'rate-limited' | 'unconfirmed';

/** Uma escrita na carteira sem resultado conhecido: recusada com 401 (nada foi gravado) ou sem resposta. */
export interface SessionWrite {
  method: string;
  url: string;
  outcome: 'refused' | 'unanswered';
}

export interface SessionEnd {
  /** `signed-out`: a pessoa saiu; `lost`: a sessão se perdeu; `switched`: o navegador agora é de outra conta. */
  reason: 'signed-out' | 'lost' | 'switched';
  /** Veio de outra aba. */
  elsewhere: boolean;
  /** O que foi digitado pode voltar para a mesma conta (só quando a sessão se perdeu). */
  keepForm: boolean;
  /** A conta que saiu da tela. */
  userId: string;
  write: SessionWrite | null;
}

/** Esperas antes da 2ª à 5ª tentativa de uma renovação que recebeu 409. */
const CONFLICT_DELAYS_MS: readonly number[] = [500, 1000, 1500, 2000];
const CONFLICT_JITTER_MS = 250;
/** O auth tolera o token antigo por 10 s: depois disto, repetir revogaria a sessão. */
const CONFLICT_WINDOW_MS = 8000;
const DEFAULT_RETRY_AFTER_SECONDS = 60;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * A sessão no navegador (D-18). O token de acesso só existe no campo privado daqui: não vai para signal, armazenamento,
 * URL, log nem mensagem entre abas. Depois de `active`, uma falha passageira é erro do pedido, e a sessão continua.
 */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly api = inject(AuthApi);
  private readonly locks = inject(SESSION_LOCKS);
  private readonly channel = inject(SESSION_CHANNEL);
  private readonly clock = inject(SESSION_CLOCK);
  private readonly origin = inject(DOCUMENT).location.origin;

  private readonly statusState = signal<SessionStatus>('resuming');
  private readonly userState = signal<SessionUser | null>(null);
  private readonly generationState = signal(0);
  /** A entrada em outra aba que ligou o aviso: de que conta, e quando. */
  private readonly enteredElsewhereState = signal<{ userId: string; sentAt: number } | null>(null);
  private readonly lastEndState = signal<SessionEnd['reason'] | null>(null);
  private readonly generationOverSubject = new Subject<void>();
  private readonly endedSubject = new Subject<SessionEnd>();
  private readonly signedOutElsewhereSubject = new Subject<string>();

  #token: string | null = null;
  #tokenVersion = 0;
  private startedAt = 0;
  private renewal: LockedRun<RenewalOutcome> | null = null;
  private renewableAt = 0;
  private restoring = false;
  private write: SessionWrite | null = null;
  private isEntryHeld: () => boolean = () => false;

  readonly status = this.statusState.asReadonly();
  readonly user = this.userState.asReadonly();
  /** Muda quando uma sessão acaba ou a conta troca. A porta das rotas protegidas é chaveada por ela. */
  readonly generation = this.generationState.asReadonly();
  /** Outra aba entrou enquanto havia algo digitado na tela de entrada. */
  readonly signedInElsewhere = computed(() => this.enteredElsewhereState() !== null);
  /** Como acabou a última sessão desta aba, até a próxima começar. Só na memória: a recarga apaga. */
  readonly lastEnd = this.lastEndState.asReadonly();
  /** Sorteada por documento, só na memória: a geração recomeça em 0 na recarga. Não é segredo. */
  private readonly documentMark = Math.random().toString(36).slice(2);

  /** Falso num endereço sem contexto seguro, onde não dá para entrar. */
  readonly supported = this.locks !== null;
  /** Antes de `ended`: os pedidos da geração que acabou são cancelados. */
  readonly generationOver: Observable<void> = this.generationOverSubject.asObservable();
  /** Quem guarda dado da conta se limpa aqui. Emite antes de qualquer componente sair da tela. */
  readonly ended: Observable<SessionEnd> = this.endedSubject.asObservable();
  /** Outra aba saiu de uma conta em que esta já não está: o que esperava por ela precisa ser descartado. */
  readonly signedOutElsewhere: Observable<string> = this.signedOutElsewhereSubject.asObservable();

  constructor() {
    this.channel.listen((message) => {
      this.receive(message);
    });
  }

  /** A primeira conferência: renova se ainda não se sabe quem é. Resolve quando há uma resposta, ou em 15 s. */
  resume(): Promise<void> {
    return this.status() === 'resuming' ? this.renew().then(() => undefined) : Promise.resolve();
  }

  /**
   * Renova a sessão. Pedidos simultâneos dividem uma só renovação. Quem chama desiste em 15 s (`failed`), mas o pedido
   * não é abortado, e a resposta tardia vale.
   */
  renew(): Promise<RenewalOutcome> {
    if (this.locks === null) {
      this.statusState.set('signed-out');
      return Promise.resolve('failed');
    }
    if (this.status() === 'unavailable') {
      this.statusState.set('resuming');
    }
    if (this.renewal === null && this.clock.now() < this.renewableAt) {
      this.giveUpOnResume();
      return Promise.resolve('failed');
    }
    this.renewal ??= this.startRenewal();
    return this.patiently(this.renewal).then((outcome) => {
      if (outcome === 'not-sent' || outcome === 'no-response') {
        this.giveUpOnResume();
        return 'failed';
      }
      return outcome;
    });
  }

  /**
   * A página voltou do histórico: renova antes de o conteúdo reaparecer. Um 401 aqui descarta o formulário, porque não
   * dá para saber se a sessão se perdeu ou se a pessoa saiu em outra aba.
   */
  renewAfterRestore(): Promise<RenewalOutcome> {
    this.restoring = true;
    return this.renew();
  }

  signIn(credentials: Credentials): Promise<EntryOutcome> {
    return this.enter(() => this.api.login(credentials));
  }

  register(credentials: Credentials): Promise<EntryOutcome> {
    return this.enter(() => this.api.register(credentials));
  }

  /** Só o 204 encerra. Desiste em 15 s sem abortar o pedido. */
  async signOut(): Promise<SignOutOutcome> {
    const run = underSessionLock(this.locks, async (): Promise<SignOutOutcome> => {
      try {
        if ((await firstValueFrom(this.api.logout())) !== 204) {
          return 'unconfirmed';
        }
      } catch (error: unknown) {
        return toApiError(error).status === 429 ? 'rate-limited' : 'unconfirmed';
      }
      const user = this.user();
      if (user !== null) {
        this.channel.post({ type: 'ended', userId: user.id, sentAt: this.clock.now(), reason: 'signed-out' });
      }
      this.end('signed-out', false);
      return 'signed-out';
    });
    const outcome = await this.patiently(run);
    return outcome === 'not-sent' || outcome === 'no-response' ? 'unconfirmed' : outcome;
  }

  /**
   * A tela de entrada diz quando há algo digitado: aí o aviso de outra aba não entra sozinho, e `signedInElsewhere`
   * liga. Devolve como desfazer.
   */
  holdEntryWhile(isTyping: () => boolean): () => void {
    this.isEntryHeld = isTyping;
    return () => {
      this.isEntryHeld = () => false;
      this.enteredElsewhereState.set(null);
    };
  }

  /**
   * A marca da sessão desta aba, para o que vai no `history.state` e só vale nela: muda na recarga e quando a sessão
   * acaba. `null` sem conta. Opaca: não deriva do token nem da conta.
   */
  sessionMark(): string | null {
    return this.user() === null ? null : `${this.documentMark}.${String(this.generation())}`;
  }

  /** Cópia do pedido com o token atual. Fora das rotas da carteira, ou sem token, o pedido sai como veio. */
  authorize(request: HttpRequest<unknown>): { request: HttpRequest<unknown>; tokenVersion: number } {
    const token = isWalletUrl(request.url, this.origin) ? this.#token : null;
    return {
      request: token === null ? request : request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }),
      tokenVersion: this.#tokenVersion,
    };
  }

  /** O token que um pedido levou ainda é o atual? */
  isCurrentToken(tokenVersion: number): boolean {
    return tokenVersion === this.#tokenVersion;
  }

  /** Acompanha uma escrita na carteira, para o fim da sessão dizer o que foi feito dela. */
  trackWrite(method: string, url: string): { refused(): void; resent(): void; answered(): void } {
    const write: SessionWrite = { method, url, outcome: 'unanswered' };
    this.write = write;
    return {
      refused: () => {
        write.outcome = 'refused';
      },
      resent: () => {
        write.outcome = 'unanswered';
      },
      answered: () => {
        if (this.write === write) this.write = null;
      },
    };
  }

  private startRenewal(): LockedRun<RenewalOutcome> {
    const run = underSessionLock(this.locks, () => this.requestRenewal());
    return {
      sent: () => run.sent(),
      done: run.done.then((outcome) => {
        this.renewal = null;
        return outcome;
      }),
    };
  }

  /** Uma renovação, com as repetições do 409, já sob a trava. Aplica a resposta antes de soltá-la. */
  private async requestRenewal(): Promise<RenewalOutcome> {
    const firstSentAt = this.clock.now();
    for (let attempt = 0; ; attempt++) {
      try {
        this.start(await firstValueFrom(this.api.refresh()));
        return 'renewed';
      } catch (error: unknown) {
        const { status, retryAfterSeconds } = toApiError(error);
        if (status === 401) {
          this.lose();
          return 'ended';
        }
        if (status === 409 && attempt < CONFLICT_DELAYS_MS.length) {
          await sleep(CONFLICT_DELAYS_MS[attempt] + Math.floor(this.clock.random() * CONFLICT_JITTER_MS));
          if (this.clock.now() - firstSentAt <= CONFLICT_WINDOW_MS) continue;
        }
        if (status === 429) {
          this.renewableAt = this.clock.now() + (retryAfterSeconds ?? DEFAULT_RETRY_AFTER_SECONDS) * 1000;
        }
        this.giveUpOnResume();
        return 'failed';
      }
    }
  }

  private async enter(send: () => Observable<AuthResponse>): Promise<EntryOutcome> {
    const outcome = await underSessionLock(this.locks, async (): Promise<EntryOutcome> => {
      try {
        const auth = await firstValueFrom(send());
        this.start(auth);
        this.channel.post({ type: 'started', userId: auth.user.id, sentAt: this.clock.now() });
        return { kind: 'entered' };
      } catch (error: unknown) {
        return { kind: 'failed', error: toApiError(error) };
      }
    }).done;
    return outcome === 'not-sent' ? { kind: 'not-sent' } : outcome;
  }

  /** Espera a tarefa por até 15 s. Ela continua, e o que responder depois ainda vale. */
  private patiently<T>(run: LockedRun<T>): Promise<T | 'not-sent' | 'no-response'> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        resolve(run.sent() ? 'no-response' : 'not-sent');
      }, PATIENCE_MS);
      void run.done.then(resolve, reject).finally(() => {
        clearTimeout(timer);
      });
    });
  }

  /** Sem resposta ou com falha passageira: quem conferia passa a não saber; quem está dentro ou fora continua. */
  private giveUpOnResume(): void {
    if (this.status() === 'resuming') {
      this.statusState.set('unavailable');
    }
  }

  private start({ accessToken, user }: AuthResponse): void {
    const current = this.user();
    if (current !== null && current.id !== user.id) {
      this.end('switched', true);
    }
    if (this.user() === null) {
      this.startedAt = this.clock.now();
    }
    this.#token = accessToken;
    this.#tokenVersion++;
    this.userState.set({ id: user.id, email: user.email });
    this.statusState.set('active');
    this.enteredElsewhereState.set(null);
    this.lastEndState.set(null);
    this.restoring = false;
  }

  /** O 401 da renovação: a única resposta que encerra. Numa aba que nunca esteve dentro, não há a quem avisar. */
  private lose(): void {
    const user = this.user();
    if (user !== null) {
      this.channel.post({ type: 'ended', userId: user.id, sentAt: this.clock.now(), reason: 'lost' });
    }
    this.end('lost', false);
  }

  /**
   * Fim da sessão ou troca de conta. Primeiro somem o token e a conta e muda a geração; depois os pedidos dela são
   * cancelados; só então quem guarda dado é avisado.
   */
  private end(reason: SessionEnd['reason'], elsewhere: boolean): void {
    const user = this.user();
    const keepForm = reason === 'lost' && !this.restoring;
    const write = this.write === null ? null : { ...this.write };
    this.#token = null;
    this.write = null;
    this.restoring = false;
    // A sessão que a outra aba abriu já não é certa: o aviso de que ela entrou não vale mais.
    this.enteredElsewhereState.set(null);
    this.statusState.set(reason === 'switched' ? 'resuming' : 'signed-out');
    if (user === null) {
      return;
    }
    this.lastEndState.set(reason);
    this.userState.set(null);
    this.generationState.update((generation) => generation + 1);
    this.generationOverSubject.next();
    this.endedSubject.next({ reason, elsewhere, keepForm, userId: user.id, write });
  }

  /**
   * Uma conta saiu ou se perdeu em outra aba, com esta fora. Se é a que tinha entrado lá, o aviso disso deixa de valer;
   * um `ended` anterior àquela entrada não o desliga.
   */
  private endedElsewhereWhileOut({ userId, sentAt, reason }: Extract<SessionMessage, { type: 'ended' }>): void {
    const entered = this.enteredElsewhereState();
    if (entered?.userId === userId && sentAt >= entered.sentAt) {
      this.enteredElsewhereState.set(null);
    }
    if (reason === 'signed-out') {
      this.signedOutElsewhereSubject.next(userId);
    }
  }

  /** A tabela "Entre abas" da spec. Quem recebe um aviso não o repete. */
  private receive(message: SessionMessage): void {
    const user = this.user();
    if (message.type === 'ended') {
      if (user === null) {
        this.endedElsewhereWhileOut(message);
      } else if (user.id === message.userId && message.sentAt >= this.startedAt) {
        this.end(message.reason, true);
      }
    } else if (user !== null) {
      if (user.id === message.userId) return;
      // Limpa antes de renovar: até a resposta, a aba não sabe de quem é a sessão.
      this.end('switched', true);
      void this.renew();
    } else if (this.status() === 'unavailable') {
      void this.renew();
    } else if (this.status() === 'signed-out') {
      if (this.isEntryHeld()) {
        this.enteredElsewhereState.set({ userId: message.userId, sentAt: message.sentAt });
      } else {
        void this.renew();
      }
    }
  }
}
