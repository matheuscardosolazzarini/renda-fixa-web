import { TestBed } from '@angular/core/testing';
import { SESSION_CHANNEL, SessionMessage } from './session-channel';

class BroadcastChannelStub {
  static last: BroadcastChannelStub;
  readonly posted: unknown[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  closed = false;

  constructor(readonly name: string) {
    BroadcastChannelStub.last = this;
  }

  postMessage(message: unknown): void {
    this.posted.push(message);
  }

  close(): void {
    this.closed = true;
  }
}

describe('SESSION_CHANNEL', () => {
  const message: SessionMessage = { type: 'ended', userId: 'conta', sentAt: 10, reason: 'lost' };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function open() {
    vi.stubGlobal('BroadcastChannel', BroadcastChannelStub);
    const channel = TestBed.inject(SESSION_CHANNEL);
    return { channel, browser: BroadcastChannelStub.last };
  }

  it('usa o canal rende-sessao e envia a mensagem como veio', () => {
    // Arrange
    const { channel, browser } = open();

    // Act
    channel.post(message);

    // Assert
    expect(browser.name).toBe('rende-sessao');
    expect(browser.posted).toEqual([message]);
  });

  it('entrega só o que tem a forma de um aviso de sessão', () => {
    // Arrange
    const { channel, browser } = open();
    const received: SessionMessage[] = [];
    channel.listen((incoming) => received.push(incoming));
    const invalid = [
      null,
      'ended',
      { type: 'other', userId: 'conta', sentAt: 1 },
      { type: 'started', sentAt: 1 },
      { type: 'started', userId: 'conta' },
      { type: 'ended', userId: 'conta', sentAt: 1 },
      { type: 'ended', userId: 'conta', sentAt: 1, reason: 'outro' },
    ];
    const started: SessionMessage = { type: 'started', userId: 'conta', sentAt: 11 };

    // Act
    for (const data of [...invalid, message, started]) browser.onmessage?.({ data });

    // Assert
    expect(received).toEqual([message, started]);
  });

  it('fecha o canal quando o app é destruído', () => {
    // Arrange
    const { browser } = open();

    // Act
    TestBed.resetTestingModule();

    // Assert
    expect(browser.closed).toBe(true);
  });

  it('sem BroadcastChannel, não quebra', () => {
    // Arrange
    vi.stubGlobal('BroadcastChannel', undefined);
    const channel = TestBed.inject(SESSION_CHANNEL);

    // Act
    const act = () => {
      channel.listen(() => undefined);
      channel.post(message);
    };

    // Assert
    expect(act).not.toThrow();
  });
});
