import { expect } from '@playwright/test';
import type { IncomingHttpHeaders } from 'node:http';

/** A política da D-15, com o nonce da resposta. Cada diretiva está explicada no template do Nginx. */
export function contentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'none'",
    `script-src 'self' 'nonce-${nonce}'`,
    `style-src 'self' 'nonce-${nonce}'`,
    "font-src 'self'",
    "img-src 'self'",
    "connect-src 'self'",
    "base-uri 'self'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "require-trusted-types-for 'script'",
    'trusted-types angular angular#bundler angular#components',
  ].join('; ');
}

/** O nonce do cabeçalho da resposta: os 16 bytes do `$request_id`, em hexadecimal. Vazio se não houver. */
export function cspNonce(headers: Record<string, string | string[] | undefined>): string {
  return /'nonce-([0-9a-f]{32})'/.exec(String(headers['content-security-policy']))?.[1] ?? '';
}

/** Os cabeçalhos de segurança de valor fixo que toda resposta do Nginx leva, além da política (D-15). */
const FIXED_HEADERS = {
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
} as const;

/** Confere os quatro, com o valor exato: um cabeçalho repetido viria como "DENY, DENY". */
export function expectSecurityHeaders(headers: IncomingHttpHeaders, answer: string): void {
  const nonce = cspNonce(headers);
  expect(nonce, `nonce em ${answer}`).not.toBe('');
  expect(headers['content-security-policy'], `content-security-policy em ${answer}`).toBe(contentSecurityPolicy(nonce));
  for (const [name, value] of Object.entries(FIXED_HEADERS)) {
    expect(headers[name], `${name} em ${answer}`).toBe(value);
  }
}
