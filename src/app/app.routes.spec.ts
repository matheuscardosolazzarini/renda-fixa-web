import { Title } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';

const ID = '24e7dc84-5fd4-4f14-91de-7a2e4156cade';

/** Rotas da D-09: URL, `<h1>` da página e título da aba. */
const ROUTES: readonly { url: string; h1: string; title: string }[] = [
  { url: '/', h1: 'Apresentação', title: 'Rende' },
  { url: '/inicio', h1: 'Início', title: 'Início — Rende' },
  { url: '/investimentos', h1: 'Meus investimentos', title: 'Meus investimentos — Rende' },
  { url: '/investimentos/novo', h1: 'Cadastrar investimento', title: 'Cadastrar investimento — Rende' },
  { url: `/investimentos/${ID}`, h1: 'Detalhe do investimento', title: 'Detalhe do investimento — Rende' },
  { url: `/investimentos/${ID}/editar`, h1: 'Editar investimento', title: 'Editar investimento — Rende' },
  { url: '/depositos', h1: 'Depósitos', title: 'Depósitos — Rende' },
  { url: '/depositos/novo', h1: 'Registrar depósito', title: 'Registrar depósito — Rende' },
  { url: '/cdi-e-inflacao', h1: 'CDI e inflação', title: 'CDI e inflação — Rende' },
  { url: '/sobre-o-projeto', h1: 'Sobre o projeto', title: 'Sobre o projeto — Rende' },
];

describe('rotas do app (D-09)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('mostra a Apresentação na raiz, sem redirecionar (T-20)', async () => {
    // Arrange
    const harness = await RouterTestingHarness.create();

    // Act
    await harness.navigateByUrl('/');

    // Assert
    expect(TestBed.inject(Router).url).toBe('/');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Apresentação');
  });

  it.each(ROUTES)('carrega a página de $url com um único <h1> "$h1" (T-21)', async ({ url, h1 }) => {
    // Arrange
    const harness = await RouterTestingHarness.create();

    // Act
    await harness.navigateByUrl(url);

    // Assert
    const headings = harness.routeNativeElement?.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings?.[0].textContent).toBe(h1);
  });

  it.each(ROUTES)('define o título "$title" em $url (T-30)', async ({ url, title }) => {
    // Arrange
    const harness = await RouterTestingHarness.create();

    // Act
    await harness.navigateByUrl(url);

    // Assert
    expect(TestBed.inject(Title).getTitle()).toBe(title);
  });
});
