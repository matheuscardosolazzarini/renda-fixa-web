import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Params, RouterLink, RouterLinkActive } from '@angular/router';

/** Ícones do menu (os do artboard `CelularInicio`): casa, lista, mais e gráfico. */
export type NavIcon = 'home' | 'list' | 'plus' | 'chart';

export interface NavItem {
  /** Nome completo, mostrado nas abas do desktop. */
  readonly label: string;
  /** Nome curto, mostrado na barra do celular quando o completo não cabe. */
  readonly shortLabel?: string;
  readonly link: string;
  readonly icon: NavIcon;
  /** Query string do link (por exemplo, o `?data=` escolhido). Sem ela, o link vai sem query. */
  readonly queryParams?: Params;
}

/**
 * Navegação principal: um único `<nav aria-label="Principal">` que muda só de CSS entre os tamanhos. Acima de 640px
 * são abas no topo; até 640px, uma barra fixa embaixo. Os dois textos (`label` e `shortLabel`) são renderizados e o
 * que não cabe no tamanho atual fica com `display: none`, então o nome acessível é sempre o texto visível.
 */
@Component({
  selector: 'rf-nav',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './rf-nav.html',
  styleUrl: './rf-nav.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RfNav {
  readonly items = input.required<readonly NavItem[]>();
  /**
   * Marca o item da rota ativa (`aria-current="page"` e o destaque). Falso quando a tela não é nenhum dos destinos, como
   * na página não encontrada: `/cdi-e-inflacao/x` não é a CDI e inflação.
   */
  readonly markCurrent = input(true);
}
