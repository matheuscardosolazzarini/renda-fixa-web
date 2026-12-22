import { Component, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RfNav, type NavItem } from './rf-nav';

@Component({ selector: 'rf-nav-fake-page', template: '' })
class FakePage {}

const ITEMS: readonly NavItem[] = [
  { label: 'Início', link: '/inicio', icon: 'home' },
  { label: 'Meus investimentos', shortLabel: 'Investimentos', link: '/investimentos', icon: 'list' },
  { label: 'Depósitos', link: '/depositos', icon: 'plus' },
  { label: 'CDI e inflação', link: '/cdi-e-inflacao', icon: 'chart' },
];

@Component({
  selector: 'rf-nav-test-host',
  imports: [RfNav],
  template: `<rf-nav [items]="items" />`,
})
class NavHost {
  readonly items = ITEMS;
}

@Component({
  selector: 'rf-nav-test-host-without-current',
  imports: [RfNav],
  template: `<rf-nav [items]="items" [markCurrent]="false" />`,
})
class NavHostWithoutCurrent {
  readonly items = ITEMS;
}

describe('RfNav', () => {
  async function render(activeUrl: string, host: Type<unknown> = NavHost): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'inicio', component: FakePage },
          { path: 'investimentos', component: FakePage },
          { path: 'depositos', component: FakePage },
          { path: 'cdi-e-inflacao', component: FakePage },
        ]),
      ],
    });
    await TestBed.inject(Router).navigateByUrl(activeUrl);
    const fixture = TestBed.createComponent(host);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('renderiza um único nav "Principal" com um link por item, cada um com o destino certo (T-58)', async () => {
    // Arrange / Act
    const root = await render('/inicio');

    // Assert
    const navs = root.querySelectorAll('nav');
    const links = Array.from(root.querySelectorAll('nav a'));
    expect(navs).toHaveLength(1);
    expect(navs[0].getAttribute('aria-label')).toBe('Principal');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/inicio',
      '/investimentos',
      '/depositos',
      '/cdi-e-inflacao',
    ]);
  });

  it('marca só o link ativo com aria-current="page" e a classe de ativo (T-58)', async () => {
    // Arrange / Act
    const root = await render('/investimentos');

    // Assert
    const links = Array.from(root.querySelectorAll('nav a'));
    expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([null, 'page', null, null]);
    expect(links.map((link) => link.classList.contains('rf-nav__link--active'))).toEqual([false, true, false, false]);
  });

  it('com markCurrent falso não marca nenhum link como atual, nem com a classe de ativo (QA-W5-B09)', async () => {
    // Arrange / Act
    const root = await render('/cdi-e-inflacao', NavHostWithoutCurrent);

    // Assert
    const links = Array.from(root.querySelectorAll('nav a'));
    expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([null, null, null, null]);
    expect(links.map((link) => link.classList.contains('rf-nav__link--active'))).toEqual([false, false, false, false]);
  });

  it('renderiza label e shortLabel em elementos separados, e só cria o curto quando o item o tem (T-59)', async () => {
    // Arrange / Act
    const root = await render('/inicio');

    // Assert
    const links = Array.from(root.querySelectorAll('nav a'));
    expect(links[1].querySelector('.rf-nav__label')?.textContent.trim()).toBe('Meus investimentos');
    expect(links[1].querySelector('.rf-nav__short-label')?.textContent.trim()).toBe('Investimentos');
    expect(links[0].querySelector('.rf-nav__label')?.textContent.trim()).toBe('Início');
    expect(links[0].querySelector('.rf-nav__short-label')).toBeNull();
  });

  it('põe aria-hidden em todos os ícones, cada item com o desenho do seu ícone (T-59)', async () => {
    // Arrange / Act
    const root = await render('/inicio');

    // Assert
    const icons = Array.from(root.querySelectorAll('nav a svg'));
    expect(icons).toHaveLength(4);
    expect(icons.every((icon) => icon.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(icons.every((icon) => icon.getAttribute('stroke') === 'currentColor')).toBe(true);
    expect(new Set(icons.map((icon) => icon.innerHTML)).size).toBe(4);
  });
});
