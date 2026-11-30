import { ChangeDetectionStrategy, Component } from '@angular/core';

interface PaletteToken {
  /** Final do nome do token: `ink-950` é `--palette-ink-950`. */
  readonly id: string;
}

interface SemanticToken {
  /** Final do nome do token: `bg` é `--color-bg`. */
  readonly id: string;
  /** Para que serve o papel, em uma frase. */
  readonly role: string;
}

// Mesma ordem e mesmos nomes de `src/styles/tokens/_primitives.scss` (tabela 4.1 do DESIGN.md).
const PALETTE_IDS = [
  'ink-950',
  'ink-900',
  'ink-850',
  'ink-800',
  'ink-750',
  'ink-700',
  'steel-600',
  'steel-500',
  'steel-300',
  'fog-400',
  'fog-50',
  'ice-300',
  'ice-100',
  'coral-400',
  'coral-950',
  'coral-800',
] as const;

// Mesma ordem e mesmos nomes de `src/styles/tokens/_semantic.scss` (tabela 4.2 do DESIGN.md).
const SEMANTIC_TOKENS: readonly SemanticToken[] = [
  { id: 'bg', role: 'Fundo da página.' },
  { id: 'surface', role: 'Fundo de cartões e campos.' },
  { id: 'surface-hover', role: 'Fundo de cartão ou botão sob o mouse; também o brilho do esqueleto.' },
  { id: 'track', role: 'Trilho de barras, esqueleto e botão desabilitado.' },
  { id: 'border', role: 'Linha fina que separa blocos.' },
  { id: 'border-strong', role: 'Borda de aviso e de cartão em destaque.' },
  { id: 'border-field', role: 'Borda de campo e de botão secundário; chega a 3:1 contra o fundo.' },
  { id: 'text', role: 'Texto principal.' },
  { id: 'text-muted', role: 'Texto de apoio, dicas e prefixos.' },
  { id: 'accent', role: 'Gelo: ação principal, link e item ativo.' },
  { id: 'accent-hover', role: 'O acento sob o mouse.' },
  { id: 'on-accent', role: 'Texto sobre o acento.' },
  { id: 'positive', role: 'Ganho: o que ficou para a pessoa.' },
  { id: 'negative', role: 'Perda e erro: Imposto de Renda, IOF e mensagens de erro.' },
  { id: 'chart-invested', role: 'Gráfico: o que a pessoa depositou.' },
  { id: 'chart-yield', role: 'Gráfico: o rendimento.' },
  { id: 'chart-tax', role: 'Gráfico: o imposto.' },
  { id: 'danger-bg', role: 'Fundo do aviso de erro.' },
  { id: 'danger-border', role: 'Borda do aviso de erro.' },
  { id: 'focus', role: 'Anel de foco do teclado.' },
  { id: 'pulse-primary', role: 'Pulso do botão primário.' },
  { id: 'pulse-secondary', role: 'Pulso do botão secundário.' },
];

/** Página de fundamentos "Cores": cada token com uma amostra e o nome (DESIGN.md, seção 4). */
@Component({
  selector: 'rf-colors-foundation',
  templateUrl: './colors-foundation.html',
  styleUrl: './colors-foundation.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RfColorsFoundation {
  protected readonly palette: readonly PaletteToken[] = PALETTE_IDS.map((id) => ({ id }));
  protected readonly semantic = SEMANTIC_TOKENS;
}
