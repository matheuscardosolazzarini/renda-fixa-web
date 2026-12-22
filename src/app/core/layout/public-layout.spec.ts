import { Router, type Routes } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PUBLIC_LAYOUT_DATA, startsOnPublicLayout } from './public-layout';

describe('startsOnPublicLayout', () => {
  const PUBLIC_ROUTES: Routes = [
    { path: '', pathMatch: 'full', data: PUBLIC_LAYOUT_DATA, children: [] },
    { path: 'inicio', children: [] },
  ];

  function parse(url: string): ReturnType<Router['parseUrl']> {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    return TestBed.inject(Router).parseUrl(url);
  }

  it('é verdadeiro na raiz quando a rota de caminho vazio declara o cabeçalho público (T-300)', () => {
    // Arrange
    const url = parse('/');

    // Act
    const result = startsOnPublicLayout(PUBLIC_ROUTES, url);

    // Assert
    expect(result).toBe(true);
  });

  it('continua verdadeiro na raiz com query string e fragmento', () => {
    // Arrange
    const url = parse('/?data=2026-11-30#como');

    // Act
    const result = startsOnPublicLayout(PUBLIC_ROUTES, url);

    // Assert
    expect(result).toBe(true);
  });

  it('é falso numa rota do app', () => {
    // Arrange
    const url = parse('/inicio');

    // Act
    const result = startsOnPublicLayout(PUBLIC_ROUTES, url);

    // Assert
    expect(result).toBe(false);
  });

  it('é falso na raiz quando a rota de caminho vazio não declara o cabeçalho público', () => {
    // Arrange
    const url = parse('/');

    // Act
    const result = startsOnPublicLayout([{ path: '', children: [] }], url);

    // Assert
    expect(result).toBe(false);
  });
});
