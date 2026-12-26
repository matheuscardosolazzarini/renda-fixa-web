import { LiveAnnouncer } from '@angular/cdk/a11y';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AccountSwitch } from '../../../core/session/account-switch';
import { TODAY } from '../../../core/time/today-in-sao-paulo';
import { HomePage } from './home-page';

describe('HomePage: a conta mudou em outra aba (T-377)', () => {
  async function render(email: string | null): Promise<{ root: HTMLElement; announce: ReturnType<typeof vi.fn> }> {
    const announce = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: TODAY, useValue: () => '2026-11-30' },
        { provide: LiveAnnouncer, useValue: { announce } },
        { provide: AccountSwitch, useValue: { take: () => email } },
      ],
    });
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    return { root: fixture.nativeElement as HTMLElement, announce };
  }

  it('mostra e anuncia o aviso com o e-mail da conta nova', async () => {
    // Arrange / Act
    const { root, announce } = await render('outra@example.com');

    // Assert
    const expected = 'Você entrou com outra conta em outra aba. Esta aba agora mostra a conta outra@example.com.';
    expect(root.querySelector('rf-notice')?.textContent.replace(/\s+/g, ' ').trim()).toBe(expected);
    expect(String(announce.mock.calls[0]?.[0]).replace(/\s+/g, ' ')).toBe(expected);
  });

  it('sem troca de conta, não há aviso', async () => {
    // Arrange / Act
    const { root } = await render(null);

    // Assert
    expect(root.textContent).not.toContain('outra conta');
  });
});
