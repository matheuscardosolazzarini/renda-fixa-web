import { expect } from '@playwright/test';
import type { IncomingHttpHeaders } from 'node:http';

/** Os cabeçalhos de segurança que toda resposta do Nginx leva (D-15). */
export const SECURITY_HEADERS = {
  'content-security-policy': "frame-ancestors 'none'",
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
} as const;

/** Confere os quatro, com o valor exato: um cabeçalho repetido viria como "DENY, DENY". */
export function expectSecurityHeaders(headers: IncomingHttpHeaders, answer: string): void {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    expect(headers[name], `${name} em ${answer}`).toBe(value);
  }
}
