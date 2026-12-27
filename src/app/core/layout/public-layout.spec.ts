import { Router, type Routes } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ACCOUNT_LAYOUT_DATA, PUBLIC_LAYOUT_DATA, startsOnPublicLayout } from './public-layout';

describe('startsOnPublicLayout', () => {
  const PUBLIC_ROUTES: Routes = [
    { path: '', pathMatch: 'full', data: PUBLIC_LAYOUT_DATA, children: [] },
    { path: 'inicio', children: [] },
    { path: 'entrar', data: ACCOUNT_LAYOUT_DATA, children: [] },
    { path: 'criar-conta', data: ACCOUNT_LAYOUT_DATA, children: [] },
  ];

  function parse(url: string): ReturnType<Router['parseUrl']> {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    return TestBed.inject(Router).parseUrl(url);
  }

  it('é o da Apresentação na raiz quando a rota de caminho vazio o declara (T-300)', () => {
    // Arrange
    const url = parse('/');

    // Act
    const result = startsOnPublicLayout(PUBLIC_ROUTES, url);

    // Assert
    expect(result).toBe('presentation');
  });

  it('continua o da Apresentação na raiz com query string e fragmento', () => {
    // Arrange
    const url = parse('/?data=2026-11-30#como');

    // Act
    const result = startsOnPublicLayout(PUBLIC_ROUTES, url);

    // Assert
    expect(result).toBe('presentation');
  });

  it('não há cabeçalho público numa rota do app', () => {
    // Arrange
    const url = parse('/inicio');

    // Act
    const result = startsOnPublicLayout(PUBLIC_ROUTES, url);

    // Assert
    expect(result).toBeNull();
  });

  it('não há cabeçalho público na raiz quando a rota de caminho vazio não o declara', () => {
    // Arrange
    const url = parse('/');

    // Act
    const result = startsOnPublicLayout([{ path: '', children: [] }], url);

    // Assert
    expect(result).toBeNull();
  });

  it.each(['/entrar', '/entrar?voltar=%2Fdepositos', '/criar-conta'])(
    'é o das telas de conta em %s (T-391)',
    (path) => {
      // Arrange
      const url = parse(path);

      // Act
      const result = startsOnPublicLayout(PUBLIC_ROUTES, url);

      // Assert
      expect(result).toBe('account');
    },
  );

  it('um endereço abaixo de /entrar não existe: nasce com o cabeçalho do app', () => {
    // Arrange
    const url = parse('/entrar/outra');

    // Act
    const result = startsOnPublicLayout(PUBLIC_ROUTES, url);

    // Assert
    expect(result).toBeNull();
  });
});
