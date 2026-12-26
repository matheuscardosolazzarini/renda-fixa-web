import { expect } from '@playwright/test';
import { expectSecurityHeaders } from '../support/cabecalhos';
import { newAccountHeaders } from '../support/conta-de-teste';
import { rawGet, rawRequest, type RawRequest } from '../support/raw-http';
import { test } from '../support/csp';

// Projeto `imagem` (T-342, D-15): os cabeçalhos de segurança em cada tipo de resposta do Nginx. O template depende do
// `add_header_inherit`: uma imagem base que não o conheça não sobe, e um `location` que perca os cabeçalhos falha aqui.
// O 502 e o 504 ficam no `imagem-sem-api`.

// Com `signedIn`, o pedido leva o token de uma conta nova: sem ele, a API responde 401 antes (W8).
const RESPONSES: { answer: string; status: number; request: RawRequest; signedIn?: boolean }[] = [
  { answer: 'a página inicial', status: 200, request: { path: '/' } },
  { answer: 'uma rota do app', status: 200, request: { path: '/investimentos/x' } },
  { answer: 'um arquivo', status: 200, request: { path: '/favicon.svg' } },
  { answer: 'um arquivo que não existe', status: 404, request: { path: '/chunk-AAAAAAAA.js' } },
  { answer: 'um endereço malformado', status: 302, request: { path: '/cdi%' } },
  { answer: 'um nome recusado', status: 421, request: { path: '/', headers: { Host: 'rende.example' } } },
  { answer: 'um nome inválido', status: 421, request: { path: '/', headers: { Host: 'rende host' } } },
  // O Nginx recusa sozinho, antes de escolher o `location`.
  {
    answer: 'um pedido inválido',
    status: 400,
    request: { path: '/', headers: { 'Content-Length': 'abc' } },
  },
  { answer: 'uma leitura da API sem token', status: 401, request: { path: '/api/Assets' } },
  { answer: 'uma leitura da API', status: 200, request: { path: '/api/Assets' }, signedIn: true },
  { answer: '/health', status: 200, request: { path: '/health' } },
  { answer: 'o 404 da API', status: 404, request: { path: '/api' }, signedIn: true },
  {
    answer: 'o 400 da API',
    status: 400,
    request: { path: '/api/Portfolio/summary?referenceDate=abc' },
    signedIn: true,
  },
  {
    answer: 'um pedido de outro site',
    status: 403,
    request: { path: '/api/Assets', headers: { 'Sec-Fetch-Site': 'cross-site' } },
  },
];

for (const { answer, status, request, signedIn = false } of RESPONSES) {
  test(`T-342 ${answer} (${String(status)}) leva os cabeçalhos de segurança`, async () => {
    // Arrange
    const headers = signedIn ? { ...request.headers, ...(await newAccountHeaders()) } : request.headers;

    // Act
    const response = await rawRequest({ ...request, headers });

    // Assert
    expect(response.status).toBe(status);
    expectSecurityHeaders(response.headers, answer);
  });
}

test('T-342 o main, os estilos, os chunks e a fonte levam os cabeçalhos junto do cache imutável', async () => {
  // Arrange
  const html = (await rawGet('/')).body;
  const main = /src="(main-[^"]+\.js)"/.exec(html)?.[1] ?? '';
  const styles = /href="(styles-[^"]+\.css)"/.exec(html)?.[1] ?? '';
  const chunk = /chunk-[\w-]+\.js/.exec((await rawGet(`/${main}`)).body)?.[0] ?? '';
  const font = /url\(["']?\.\/(media\/[^"')]+\.woff2)/.exec((await rawGet(`/${styles}`)).body)?.[1] ?? '';

  for (const name of [main, styles, chunk, font]) {
    // Act
    const response = await rawGet(`/${name}`);

    // Assert
    expect(name).not.toBe('');
    expect(response.status, name).toBe(200);
    expect(response.headers['cache-control'], name).toBe('public, max-age=31536000, immutable');
    expectSecurityHeaders(response.headers, name);
  }
});
