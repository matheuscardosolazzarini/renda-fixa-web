import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { RfButton } from '../rf-button/rf-button';
import { RfNotice, type NoticeTone } from './rf-notice';

interface NoticeArgs {
  tone: NoticeTone;
  announce: boolean;
  message: string;
}

const documentation = `
Aviso em linha, com a mensagem projetada e um espaço para a ação (\`[rfNoticeAction]\`, por exemplo "Tentar de novo").

- **Erro (coral):** o \`role="alert"\` fica só no invólucro da mensagem. A ação fica fora dele, para o leitor de tela
  não ler o botão como parte do alerta. Triângulo com exclamação.
- **Informação (gelo):** sem \`role\`. Círculo com "i". Os avisos fixos da tela (a estimativa de inflação, por exemplo)
  a pessoa lê no fluxo da página e não são anunciados.
- **\`announce\`** (falso por padrão): só para a informação que nasce de uma ação, como a confirmação "Investimento
  salvo". O texto é anunciado uma vez, em \`polite\`, depois do primeiro render, pelo \`LiveAnnouncer\` do CDK.

Os ícones têm \`aria-hidden\`: a cor e a forma ajudam o olho, o texto diz tudo.

**Para a W3:** um \`role="alert"\` com o mesmo texto não é lido de novo. Depois de um "Tentar de novo" que falha, o aviso
de erro precisa sair do DOM e voltar (por exemplo, trocá-lo por um esqueleto durante a nova tentativa) para o leitor
de tela anunciar de novo.

## Teclado

O aviso em si não é interativo. A ação projetada é um \`rf-button\` comum: Tab chega a ela, e Enter e Espaço a ativam. O
alerta não rouba o foco; quem navega por teclado segue de onde estava e encontra o botão na ordem da página.
`;

const stage = '.stage { inline-size: calc(var(--space-10) * 10); max-inline-size: calc(100vw - var(--space-8)); }';

const meta: Meta<NoticeArgs> = {
  title: 'Componentes/Aviso',
  component: RfNotice,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [RfNotice, RfButton] })],
  parameters: { docs: { description: { component: documentation } } },
  args: {
    tone: 'info',
    announce: false,
    message: 'A inflação de outubro ainda não saiu. Usamos a de setembro para estimar.',
  },
  argTypes: {
    tone: {
      control: 'inline-radio',
      options: ['info', 'error'],
      description: 'Informação (gelo, sem role) ou erro (coral, `role="alert"` na mensagem).',
      table: { type: { summary: "'info' | 'error'" }, defaultValue: { summary: 'info' } },
    },
    announce: {
      control: 'boolean',
      description:
        'Anuncia o texto uma vez em `polite` depois do primeiro render. Só na informação que nasce de uma ação.',
      table: { type: { summary: 'boolean' }, defaultValue: { summary: 'false' } },
    },
    message: { control: 'text', description: 'Mensagem (conteúdo projetado), no tom da seção 7.2 do DESIGN.md.' },
  },
  render: (args) => ({
    props: args,
    template: `<div class="stage"><rf-notice [tone]="tone" [announce]="announce">{{ message }}</rf-notice></div>`,
    styles: [stage],
  }),
};

export default meta;
type Story = StoryObj<NoticeArgs>;

export const Informacao: Story = { name: 'Informação' };

export const InformacaoAnunciada: Story = {
  name: 'Informação anunciada',
  args: { announce: true, message: 'Investimento salvo.' },
};

export const Erro: Story = {
  args: { tone: 'error', message: 'Não conseguimos carregar seus investimentos. Seus dados continuam salvos.' },
};

export const ErroComAcao: Story = {
  name: 'Erro com ação',
  parameters: { controls: { disable: true } },
  render: () => ({
    template: `
      <div class="stage">
        <rf-notice tone="error">
          Não conseguimos carregar seus investimentos. Seus dados continuam salvos.
          <button rf-button rfNoticeAction variant="secondary" type="button">Tentar de novo</button>
        </rf-notice>
      </div>`,
    styles: [stage],
  }),
};

// Duas ações e uma mensagem longa sem espaço, como a do 400 da API na tela de CDI e inflação (QA-W5-B01 e QA-W5-B06): o
// texto quebra dentro do aviso e os botões quebram de linha em vez de sair do cartão.
export const ErroComDuasAcoes: Story = {
  name: 'Erro com duas ações e mensagem longa',
  parameters: { controls: { disable: true } },
  render: () => ({
    template: `
      <div class="stage">
        <rf-notice tone="error">
          ErroDeValidacaoDaApiSemEspacos_StartDate_deve_ser_anterior_a_EndDate_e_o_periodo_nao_pode_passar_de_120_meses_0123456789
          <ng-container rfNoticeAction>
            <button rf-button variant="secondary" type="button">Escolher outras datas</button>
            <button rf-button variant="link" type="button">Ver os últimos 12 meses</button>
          </ng-container>
        </rf-notice>
      </div>`,
    styles: [stage],
  }),
};
