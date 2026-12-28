import { TestBed } from '@angular/core/testing';
import { PAGE_PROBE } from './page-probe';

describe('PAGE_PROBE', () => {
  let answer: ReturnType<typeof vi.fn<typeof fetch>>;

  beforeEach(() => {
    answer = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', answer);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('pergunta só pelo cabeçalho, sem o cache, e aceita a resposta boa', async () => {
    // Arrange
    answer.mockResolvedValue(new Response(null, { status: 200 }));

    // Act
    const up = await TestBed.inject(PAGE_PROBE)('/investimentos/1');

    // Assert
    expect(up).toBe(true);
    expect(answer).toHaveBeenCalledWith(
      '/investimentos/1',
      expect.objectContaining({ method: 'HEAD', cache: 'no-store' }),
    );
  });

  it('um erro do servidor ou a falta de resposta é página que não abre', async () => {
    // Arrange
    answer.mockResolvedValueOnce(new Response(null, { status: 502 }));
    answer.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const probe = TestBed.inject(PAGE_PROBE);

    // Act
    const results = [await probe('/investimentos/1'), await probe('/investimentos/1')];

    // Assert
    expect(results).toEqual([false, false]);
  });

  it('uma resposta que não chega é abandonada', async () => {
    // Arrange
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
    answer.mockImplementation((_, init) =>
      init?.signal?.aborted ? Promise.reject(new DOMException('tarde', 'TimeoutError')) : new Promise(() => undefined),
    );

    // Act
    const up = await TestBed.inject(PAGE_PROBE)('/investimentos/1');

    // Assert
    expect(up).toBe(false);
  });
});
