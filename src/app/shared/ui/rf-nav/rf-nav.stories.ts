import { Component, inject, input, type OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfNav, type NavItem } from './rf-nav';

const ITEMS: readonly NavItem[] = [
  { label: 'Início', link: '/inicio', icon: 'home' },
  { label: 'Meus investimentos', shortLabel: 'Investimentos', link: '/investimentos', icon: 'list' },
  { label: 'Depósitos', link: '/depositos', icon: 'plus' },
  { label: 'CDI e inflação', link: '/cdi-e-inflacao', icon: 'chart' },
];

/** O Storybook não navega: este anfitrião põe o roteador numa URL para o item ativo aparecer. */
@Component({
  selector: 'rf-nav-story-host',
  imports: [RfNav],
  template: `<rf-nav [items]="items" />`,
})
class NavStoryHost implements OnInit {
  readonly activeLink = input.required<string>();
  protected readonly items = ITEMS;
  private readonly router = inject(Router);

  ngOnInit(): void {
    this.router.resetConfig([{ path: '**', children: [] }]);
    void this.router.navigateByUrl(this.activeLink());
  }
}

const documentation = `
Navegação principal. É um único \`<nav aria-label="Principal">\` com uma lista de links; só o CSS muda entre os tamanhos.

- **Acima de 640px (desktop):** abas no topo. O item ativo fica em \`--color-text\` com sublinhado de acento.
- **Até 640px (celular):** barra fixa embaixo (\`--nav-bar-height\` mais a área segura do aparelho), com ícone e rótulo
  curto. O item ativo fica em \`--color-accent\`, **com um traço no topo do item e o rótulo em semibold**: o gelo contra o
  cinza dá só 2,36:1, e a cor sozinha não basta (WCAG 1.4.1).
- Cada item tem \`label\` (completo) e \`shortLabel\` (curto, opcional). **Os dois textos são renderizados** e o que não
  aparece no tamanho atual fica com \`display: none\`, então o nome acessível é sempre o texto que a pessoa vê (WCAG 2.5.3).
- O item ativo recebe \`aria-current="page"\` do Router. Com \`markCurrent\` falso (a página não
  encontrada), nenhum item é marcado como atual.
- Os ícones (\`home\`, \`list\`, \`plus\`, \`chart\`) são SVG com \`aria-hidden\` e só aparecem no celular.

Para ver a barra do celular, use a história "Celular" (ela abre com a janela de 390px) ou estreite a janela até 640px.

## Teclado

| Tecla | O que faz |
|---|---|
| Tab / Shift + Tab | Percorre os links na ordem do menu. Cada link é uma parada, com anel de foco de 2px. |
| Enter | Segue o link em foco e muda de tela. |

No celular, o último item não fica atrás da barra: o shell reserva o espaço da barra no fim da página e o \`scroll-padding-bottom\`
do \`html\` impede que o elemento focado fique por baixo dela.
`;

const meta: Meta = {
  title: 'Componentes/Navegação',
  component: RfNav,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [NavStoryHost] })],
  parameters: { docs: { description: { component: documentation } }, controls: { disable: true } },
  argTypes: {
    items: {
      description:
        'Itens do menu: `{ label, shortLabel?, link, icon }`, com `icon` entre `home`, `list`, `plus` e `chart`.',
      table: { type: { summary: 'NavItem[]' } },
    },
  },
};

export default meta;
type Story = StoryObj;

export const Desktop: Story = {
  parameters: { layout: 'padded' },
  render: () => ({
    template: `<rf-nav-story-host activeLink="/investimentos" />`,
  }),
};

// A barra fixa só existe até 640px, e a media query olha a janela. O Storybook estreita a janela pelo seletor de
// viewport; fora dele (o iframe isolado), o tamanho vem da janela do navegador. Fica fora da página de documentação,
// onde a barra fixa cobriria o fim do texto.
export const Celular: Story = {
  tags: ['!autodocs'],
  globals: { viewport: { value: 'celular', isRotated: false } },
  parameters: {
    layout: 'fullscreen',
    viewport: {
      options: {
        celular: { name: 'Celular (390px)', styles: { width: '390px', height: '844px' }, type: 'mobile' },
      },
    },
  },
  render: () => ({
    template: `<rf-nav-story-host activeLink="/investimentos" />`,
  }),
};
