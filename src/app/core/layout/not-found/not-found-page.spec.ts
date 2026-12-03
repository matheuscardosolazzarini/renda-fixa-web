import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NotFoundPage } from './not-found-page';

@Component({ selector: 'rf-fake-home', template: '<h1>Início falsa</h1>' })
class FakeHome {}

describe('NotFoundPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'inicio', component: FakeHome },
          { path: '**', component: NotFoundPage },
        ]),
      ],
    });
  });

  it('leva o link "Ir para o início" para /inicio (T-159)', async () => {
    // Arrange
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/rota-que-nao-existe');
    const root = harness.routeNativeElement;
    const link = Array.from(root?.querySelectorAll('a') ?? []).find(
      (anchor) => anchor.textContent.trim() === 'Ir para o início',
    );

    // Act
    link?.click();
    await harness.fixture.whenStable();

    // Assert
    expect(link).toBeDefined();
    expect(TestBed.inject(Router).url).toBe('/inicio');
  });
});
