import { HttpClient, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterLink, RouterOutlet } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

/**
 * Esquenta o que o primeiro teste de cada arquivo pagaria sozinho: o primeiro render de um componente com estilo, de um
 * `@if` e de um `@for`, a primeira navegação do roteador e o primeiro `HttpClient`. Sem isso o primeiro teste de cada
 * arquivo levava de 200 a 900 ms (e mais de 5 s com a máquina ocupada), e estourava o `testTimeout` sem que o teste
 * tivesse nada de errado. O esquenta roda em `beforeAll`, que tem o próprio prazo (`hookTimeout`), e termina com o
 * `TestBed` zerado: nenhum teste começa com o módulo de teste já instanciado.
 */
@Component({
  selector: 'rf-warm-up-page',
  imports: [RouterLink, RouterOutlet],
  template: `
    <a routerLink="/pagina">Ir</a>
    @if (title()) {
      <h1 class="rf-warm-up">{{ title() }}</h1>
    }
    @for (item of items; track item) {
      <p>{{ item }}</p>
    }
    <router-outlet />
  `,
  styles: ['.rf-warm-up { color: red; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class WarmUpPage {
  readonly title = input('Esquenta');
  protected readonly items = ['a', 'b'];
}

@Component({ selector: 'rf-warm-up-child', template: '<h2>Filha</h2>' })
class WarmUpChild {}

beforeAll(async () => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: '', component: WarmUpPage, children: [{ path: 'pagina', component: WarmUpChild }] }]),
      provideHttpClient(),
      provideHttpClientTesting(),
    ],
  });
  const harness = await RouterTestingHarness.create('/pagina');
  harness.detectChanges();
  TestBed.inject(HttpClient).get('/api/esquenta').subscribe();
  TestBed.resetTestingModule();
});

// Isolamento entre testes: o que um teste que estourou o prazo deixou instanciado não pode chegar ao seguinte. O
// `TestBed` é zerado antes de cada teste (antes de o arquivo configurar o dele) e depois de cada um (depois dos
// `afterEach` do arquivo, que ainda usam o módulo de teste).
beforeEach(() => {
  TestBed.resetTestingModule();
});

afterEach(() => {
  TestBed.resetTestingModule();
});
