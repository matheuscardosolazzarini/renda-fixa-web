import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PREVIOUS_ENTRY_PATH } from './previous-entry';

const entry = (url: string | null, sameDocument = true): unknown => ({ url, sameDocument });

/** T-470: o caminho da tela que "Voltar" abriria. */
describe('PREVIOUS_ENTRY_PATH', () => {
  const read = (navigation: unknown): string | null => {
    TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: { defaultView: { navigation } } }] });
    return TestBed.inject(PREVIOUS_ENTRY_PATH)();
  };
  const form = entry('https://rende.test/depositos/novo');

  it('devolve o caminho da entrada de trás, sem a data da URL', () => {
    const entries = [entry('https://rende.test/investimentos/1?data=2026-01-05'), form];

    expect(read({ currentEntry: { index: 1 }, entries: () => entries })).toBe('/investimentos/1');
  });

  it.each([
    ['sem a Navigation API', undefined],
    ['sem entrada atrás', { currentEntry: { index: 0 }, entries: () => [form] }],
    [
      'com a de trás em outro documento',
      { currentEntry: { index: 1 }, entries: () => [entry('https://rende.test/investimentos/1', false), form] },
    ],
    ['com o endereço oculto', { currentEntry: { index: 1 }, entries: () => [entry(null), form] }],
  ])('%s, devolve null', (_, navigation) => {
    expect(read(navigation)).toBeNull();
  });
});
