import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfTaxRuler } from './rf-tax-ruler';

interface TaxRulerArgs {
  currentRate: number;
}

const documentation = `
Régua da tabela regressiva do Imposto de Renda: as quatro faixas da RN-03 e em qual delas o depósito está agora.

| Faixa | Texto |
|---|---|
| 22,5% | até 180 dias |
| 20% | de 181 a 360 dias |
| 17,5% | de 361 a 720 dias |
| 15% | depois de 720 dias |

Os rótulos são os **dias da RN-03**, não meses aproximados.

- **Entrada \`currentRate\`:** o \`taxRate\` do depósito, como a API o manda (\`17.5\`). O componente só procura a faixa de
  mesmo valor: não conta dias nem datas (D-07).
- **Faixa atual:** barra em \`--color-accent\`, a alíquota no mesmo acento e o texto "você está aqui".
- **Anteriores e seguintes:** a barra cheia (já passou) ou tracejada (ainda vai chegar). A cor e o traço **não são a única
  pista**: o leitor de tela ouve "já passou" e "ainda vai chegar" depois de cada faixa.
- **Sem faixa igual** (alíquota zero, ou uma tabela que a lei mudou): nenhuma é marcada e nenhum texto de posição
  aparece. A régua continua mostrando a tabela.
- **Marcação:** uma \`<ol>\` com quatro itens e o nome "Imposto de Renda por tempo de aplicação". O subtítulo "quanto mais
  tempo, menos imposto" fica visível acima. O título da seção ("O imposto do seu primeiro depósito…") é da página.
- **Celular (até 640px):** as quatro faixas viram uma pilha, cada uma com a barra em cima.

## Teclado

A régua não é interativa: não entra na ordem do Tab e não responde a nenhuma tecla. Quem usa leitor de tela a percorre
como lista (quatro itens) e ouve, em cada faixa, a alíquota, o intervalo e a posição.
`;

const stage = '.stage { inline-size: var(--content-max); max-inline-size: calc(100vw - var(--space-8)); }';

const meta: Meta<TaxRulerArgs> = {
  title: 'Componentes/Régua de IR',
  component: RfTaxRuler,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [RfTaxRuler] })],
  parameters: { docs: { description: { component: documentation } } },
  args: { currentRate: 17.5 },
  argTypes: {
    currentRate: {
      control: 'number',
      description:
        'A alíquota em vigor do depósito, em pontos percentuais (`taxRate` da API). Sem faixa igual, nenhuma é marcada.',
      table: { type: { summary: 'number' } },
    },
  },
  render: (args) => ({
    props: args,
    template: `<div class="stage"><rf-tax-ruler [currentRate]="currentRate" /></div>`,
    styles: [stage],
  }),
};

export default meta;
type Story = StoryObj<TaxRulerArgs>;

export const TerceiraFaixa: Story = { name: 'Terceira faixa (17,5%)' };

export const PrimeiraFaixa: Story = { name: 'Primeira faixa (22,5%)', args: { currentRate: 22.5 } };

export const UltimaFaixa: Story = { name: 'Última faixa (15%)', args: { currentRate: 15 } };

export const SemFaixa: Story = {
  name: 'Sem faixa igual',
  args: { currentRate: 0 },
  parameters: {
    docs: {
      description: {
        story:
          'Alíquota zero (ou fora da tabela): nenhuma faixa é marcada e a régua não diz "já passou" nem "ainda vai chegar".',
      },
    },
  },
};

// Até 640px as faixas viram uma pilha, e a media query olha a janela. O Storybook estreita a janela pelo seletor de
// viewport; fora dele (o iframe isolado), o tamanho vem da janela do navegador.
export const Celular: Story = {
  tags: ['!autodocs'],
  globals: { viewport: { value: 'celular', isRotated: false } },
  parameters: {
    layout: 'padded',
    viewport: {
      options: {
        celular: { name: 'Celular (390px)', styles: { width: '390px', height: '844px' }, type: 'mobile' },
      },
    },
  },
};
