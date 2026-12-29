# Spec — A chegada das fontes não desloca a página

Rodada curta, sem fase (28/12/2026). Fecha a pendência "na Apresentação, a troca de fontes desloca o texto" do `ROADMAP.md`. Só estilo: textos, tamanhos,
pesos e fontes finais não mudam. Sem dependência nova, sem requisição nova, sem mudança na CSP.

## Causa

O app desenha a tela com `system-ui` enquanto os `.woff2` não chegam (`font-display: swap`). A largura do `system-ui` é outra em cada sistema: Segoe UI
no Windows, WenQuanYi Zen Hei no contêiner Linux do Playwright, Roboto no Android. Quando a fonte do app chega, os textos quebram em outro ponto
e o que vem abaixo muda de lugar.

## Solução

Entre a fonte do app e o `system-ui`, os tokens `--font-family-*` ganham reservas: `@font-face` com `local()`, que usa uma fonte já instalada na
máquina, e `size-adjust`, que a deixa com a largura média da fonte do app. `ascent-override`, `descent-override` e `line-gap-override` põem a
linha de base no mesmo lugar.

1. **Uma reserva por medida, não por nome.** Fontes locais com larguras diferentes ficam em famílias separadas. Se a primeira não existe na
   máquina, o navegador passa à seguinte. Só dividem uma face as que têm as mesmas larguras, conferidas nos arquivos.
2. **Um ajuste por peso.** O 600 usa o negrito da fonte local e o 400 e o 500, o regular, cada um com o seu número. A Roboto usa o regular em
   todos: desde o Android 12 ela é um arquivo só, variável, e o `local()` pode não achar o negrito dentro dele.
3. **Números calculados.** `scripts/font-fallbacks.mjs` lê os arquivos das fontes e gera `src/styles/tokens/_font-fallbacks.scss`. Um teste em
   `test:scripts` falha se o SCSS deixar de bater com as fontes instaladas.

4. **O Firefox precisa de um empurrão.** Enquanto a fonte do app está chegando, ele não começa a carga de outra `@font-face`, nem da local, e desenha
   com o `system-ui`. `core/fonts/reserve-fonts.ts` pede a carga das reservas antes de o app abrir e de novo quando a folha de estilos chega.
   Achado na medição: só com o CSS, o Firefox continuava a deslocar 104 px em 390 px.

`preload` só entra se as reservas não bastarem. `font-display` continua `swap`.

### Como cada número sai

- `size-adjust` = largura média do texto de amostra na fonte do app ÷ largura média na fonte local. O script carrega cada arquivo no Chromium do
  Playwright e mede o texto desenhado, já com o ajuste entre pares de letras (kerning), que estreita a Space Grotesk em 0,8%. As amostras são textos do app: títulos para a Space Grotesk, frases para a Inter, valores e datas para a JetBrains Mono.
- `ascent-override`, `descent-override` e `line-gap-override` = o valor da tabela `hhea` da fonte do app, em relação ao corpo da letra, ÷ `size-adjust`
  (o navegador aplica o `size-adjust` também sobre eles).
- As medidas e o SHA-256 de cada arquivo ficam em `scripts/font-fallbacks.json`. Os arquivos das fontes locais não entram no repositório.

| Arquivo local | De onde veio |
|---|---|
| Arial, Arial Bold, Consolas, Courier New | Windows 11 |
| Liberation Sans, Liberation Sans Bold, Liberation Mono | imagem `mcr.microsoft.com/playwright:v1.66.0-noble` |
| Roboto | pacote `fonts-roboto-unhinted` do Ubuntu 24.04 |
| Droid Sans Mono | código do Android 14 (`platform/frameworks/base`) |

Nestes arquivos, Arial e Liberation Sans têm as mesmas larguras no texto medido, no regular e no negrito, e por isso dividem a face. Courier New, Liberation Mono e
Droid Sans Mono também. A Roboto tem outra largura e ficou separada.

### Suporte dos navegadores

Fonte: MDN `browser-compat-data` 8.1.14 (17/12/2026).

| Recurso | Chrome e Edge | Firefox | Safari |
|---|---|---|---|
| `size-adjust` | 92 | 92 | 17 |
| `ascent-override`, `descent-override`, `line-gap-override` | 87 | 89 | 27.3 |

Sem `size-adjust`, o navegador ignora essa linha e usa a fonte local na largura dela: a troca pode deslocar a página, como antes. Sem os três
`override` (Safari 17 a 27.2), a largura fica certa e a quebra de linha também; o texto pode subir ou descer um pouco dentro da linha, cuja altura
é fixa. Sem nenhuma das fontes locais, vale o `system-ui`, como antes. A fonte final é a mesma em todos os casos.

## Testes

`e2e/troca-de-fontes.spec.ts` segura só os `.woff2`, espera a tela ficar pronta com a reserva, solta as fontes e mede o que se mexeu depois. Antes de
medir, prova a troca pela fonte com que o navegador desenhou o título (`CSS.getPlatformFontsForNode`).

- **T-480**: Apresentação em 360, 390 e 1280 px; Início, Meus investimentos, Detalhe e Entrar em 390 e 1280 px. Limite de 0,01.
- **T-481**: Apresentação em 390 e 1280 px com a fonte do navegador em 200%.
- **T-482** (Vitest): só as reservas são pedidas, também quando a folha de estilos chega depois do app, e a que falta na máquina não vira erro.
- **T-483**: no Firefox e no Chromium, cada texto da primeira seção da Apresentação fica no mesmo lugar, em 360, 390 e 1280 px.
- `scripts/font-fallbacks.test.mjs`: o SCSS é o que o script gera, as medidas são das fontes instaladas e toda fonte carregada tem reserva.

## Resultado (28/12/2026)

Deslocamento só na troca das fontes (limite 0,01), com as fontes seguradas até a tela ficar pronta:

| Tela | Linux, antes | Linux, depois | Windows, antes | Windows, depois | Roboto, antes | Roboto, depois |
|---|---|---|---|---|---|---|
| Apresentação, 360 px | 0,0086 | 0,0000 | 0,0081 | 0,0000 | 0,0080 | 0,0000 |
| Apresentação, 390 px | **0,0762** | 0,0000 | 0,0001 | 0,0000 | **0,0258** | 0,0000 |
| Apresentação, 1280 px | 0,0023 | 0,0000 | 0,0010 | 0,0000 | 0,0021 | 0,0000 |
| Início, 390 px | 0,0055 | 0,0001 | 0,0042 | 0,0000 | 0,0061 | 0,0000 |
| Início, 1280 px | **0,0171** | 0,0004 | **0,0159** | 0,0001 | **0,0182** | 0,0004 |
| Meus investimentos, 390 px | **0,0819** | 0,0004 | **0,0896** | 0,0002 | **0,0884** | 0,0004 |
| Meus investimentos, 1280 px | 0,0091 | 0,0008 | 0,0028 | 0,0004 | 0,0063 | 0,0015 |
| Detalhe, 390 px | 0,0039 | 0,0001 | 0,0024 | 0,0000 | 0,0049 | 0,0000 |
| Detalhe, 1280 px | 0,0046 | 0,0003 | 0,0022 | 0,0000 | 0,0029 | 0,0002 |
| Entrar, 390 px | 0,0006 | 0,0000 | 0,0002 | 0,0000 | 0,0003 | 0,0001 |
| Entrar, 1280 px | 0,0005 | 0,0000 | 0,0001 | 0,0000 | 0,0001 | 0,0000 |
| Apresentação, 390 px, fonte em 200% | **0,0198** | 0,0000 | **0,0200** | 0,0000 | **0,0198** | 0,0000 |
| Apresentação, 1280 px, fonte em 200% | **0,0712** | 0,0001 | **0,0681** | 0,0000 | **0,0788** | 0,0000 |

Linux é o contêiner do Playwright, com a Liberation Sans. "Roboto" é o mesmo contêiner só com a Roboto e a Droid Sans Mono, na densidade de um celular
(2,625): não é um Android de verdade. Em negrito, o que passava do limite.

- **T-300 sem segurar nada**, no contêiner: antes falhou com 0,0257, o número da pendência. Depois, 40 de 40 nas baterias abaixo.
- **Firefox 162**: em 390 px, o que vem abaixo do título descia 104 px; agora fica no lugar.
- **Tela final**: Apresentação, Entrar e Sobre o projeto em 390 e 1280 px, capturas idênticas às de antes, byte a byte.
- **Rede**: os mesmos 7 arquivos de fonte na Apresentação, cada um pedido uma vez. O `preload` não foi necessário.

### Testes

| Bateria: 20 vezes cada, 2 workers, 8 processos ocupando a CPU, sem retry | Contêiner Linux | Windows |
|---|---|---|
| T-300, T-480 e T-481 (Chromium) | 280 de 280 | 280 de 280 |
| T-483 (Chromium e Firefox) | 120 de 120 | 119 de 120 |

A falha foi do próprio Firefox, que fechou no meio do teste (violação de acesso em `xul.dll`, no registro de eventos do Windows), com a máquina quase sem
memória livre. Nenhuma asserção falhou. O mesmo caso, repetido 20 vezes sem a carga, passou 20 de 20.

Suíte completa na máquina: 2000 testes Vitest (eram 1997), 250 de scripts (eram 246), `test:e2e` 523 (eram 504), `e2e:api` 251, bundle inicial de
115.057 B (eram 114.532), 100 de acessibilidade no Lighthouse da Apresentação, no celular e no computador, e console limpo. O smoke não foi rodado.

Capturas em `capturas/troca-de-fontes/`: `apresentacao-390-*` e `apresentacao-1280-*`, com `reserva-antes`, `reserva` e `final`.

## Limites e o que fica em aberto

- O ajuste é pela largura média: palavras podem trocar de linha sem mudar o número de linhas. Um texto que cabe por um ou dois pixels ainda pode ganhar uma
  linha em outra tela ou largura. Aconteceu com "Meus investimentos" em 390 px só com a Roboto e densidade 1, combinação que não é a de um celular.
- **Safari não foi provado.** O WebKit do Playwright no Linux não acha o negrito da Liberation Sans pelo `local()`: ali o título fica no lugar, mas os
  botões da Apresentação em 390 px ainda mudam de linha (56 px). Falta conferir num Mac ou iPhone. Android de verdade também não foi testado.
- **Detalhe em 390 px pula 0,0162 por outro motivo**, antes de as fontes chegarem: a linha de dados sob o título é um esqueleto de uma linha e passa
  a duas (24 px) quando o investimento chega. Não foi corrigido aqui; resolvido na rodada seguinte (`SPEC-ACERTOS-FRONT.md`, item 3).
