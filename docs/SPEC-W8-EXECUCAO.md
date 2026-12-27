# Spec de execução — W8 Login

Status: aprovada

Aprovada pelo Matheus em 25/12/2026, com as dez decisões registradas em "Decisões do Matheus".

## Contexto

A F18 da API passou a exigir um token de acesso nas rotas da carteira, e cada conta vê só a própria. Quem cadastra, confere
a senha e emite o token é o `renda-fixa-auth`. O front ainda não tem login e continua preso à API da F17. Esta fase traz as
telas de entrar e de criar conta, a sessão no navegador, o serviço de login nas stacks e a `Content-Security-Policy`
completa, pendente desde a rodada de segurança de 24/12/2026.

Fontes: `ROADMAP.md` (W8), `ESPECIFICACAO.md` (telas de conta, UI-12 a UI-18, CA-27 a CA-41), `ARQUITETURA.md` (D-18, D-15 e
as revistas), `DESIGN.md` (seções 7, 8 e 11). Só para leitura: `API.md`, `ROADMAP.md` e `QA-A1.md` do auth; `ESPECIFICACAO.md`
(RN-22 a RN-26), `API.md` e `EXECUCAO.md` da API.

**Versões fixadas** (cada uma com a imagem de migração de sufixo `-migrator`):

| Serviço | SHA |
|---|---|
| renda-fixa-api | `6236c39b627e8d74e5c734925675c68429af0536` (Release #18) |
| renda-fixa-auth | `3764ab4adb2431aeadfa6afaa70ede52a4a607da` (a mesma do `docker-compose.yml` da API) |

**Linha de base** (registrada em 24/12/2026, a repetir na Etapa 0): 1267 testes Vitest, 90 de scripts, `test:e2e` 399,
`e2e:api` 166, smoke 95, bundle inicial de 103.578 B gzip (limite de 250.000 B).

## O que foi provado antes de escrever

Num protótipo descartável, fora do repositório, em 25/12/2026, com as quatro imagens acima, o Nginx do projeto e o build
atual do front:

| Pergunta | Resultado |
|---|---|
| As imagens baixam sem login no GHCR? | Sim, as quatro, com o rótulo do commit |
| O `AllowedHosts` do auth aceita o Nginx? | Sim: o Nginx manda `Host: auth:8080`, e `auth` está na lista |
| A checagem de "outro site" funciona atrás do proxy? | Sim, nos dois lugares. O Nginx recusa `cross-site` e `same-site` com 403, e o auth também, porque o `Sec-Fetch-Site` passa |
| O auth e a API veem o IP real? | Sim, com `KnownNetworks` igual ao IP do Nginx (`/32`). Um cliente com `X-Forwarded-For` forjado recebe 429 no 11º login e na 31ª escrita; o vizinho continua com o limite dele. Um pedido direto ao auth com o cabeçalho forjado também é contado pelo IP verdadeiro |
| Dois clientes na máquina host têm limites separados? | **Não.** No Docker Desktop, todo pedido da máquina chega com o IP do gateway da rede. Aceito: a porta só existe no loopback |
| `/api/auth` sem barra | O Nginx responde 301 com a porta interna. Precisa de um `location` próprio (P2) |
| Um caminho com `%2F` engana o Nginx? | **Sim.** `/api/auth/a%2fb%2fc/../../../.well-known/jwks.json` entrega o JWKS pelo Nginx. Um `map` sobre `$request_uri` recusa com 400 (P2, provado) |
| A CSP com nonce quebra alguma tela? | Só o `style="…"` fixo do `rf-monthly-bars`, em Chromium e Firefox. As onze telas, com dados, não têm outra violação |
| O que mudou no contrato da API? | Só o 401, o 503 e o `security` das dez operações da carteira. Nenhum schema mudou |
| O que acontece com quem já usa o Compose e tem investimentos? | O `up` falha com a mensagem da API, o app fica com 502 e **nenhum dado se perde**. Apagar a carteira e repetir o `up` conserta; voltar à versão anterior também |
| A cópia do banco do README funciona e pode ser restaurada? | Sim, no Git Bash e no PowerShell, com `//tmp`. Com `/tmp`, o Git Bash troca o caminho e o `pg_dump` falha. A restauração devolveu o investimento e o esquema antigo |

**Cookie `Secure` em `http`.** Testado com `__Secure-rende-refresh`: entrar, renovar, recarregar e renovar de novo.

| Navegador | `localhost` | `127.0.0.1` | `[::1]` | Web Locks, BroadcastChannel, `keepalive` |
|---|---|---|---|---|
| Chrome 159 | funciona | funciona | funciona | sim |
| Edge 159 | funciona | funciona | funciona | sim |
| Chromium 160 (Playwright) | funciona | funciona | funciona | sim |
| Firefox 162 (Playwright) | funciona | funciona | funciona | sim |

O que não funciona ou não foi testado:

- **Recarregar no meio da renovação perde a sessão sem `keepalive`.** O servidor troca o token, a página morre antes de
  guardar o cookie novo, e o antigo só recebe 409. Aconteceu em 13 de 24 recargas em `127.0.0.1`, nos quatro navegadores. Com
  `keepalive: true`, em nenhuma de 24.
- O Compose publica só `127.0.0.1`, então `http://[::1]:8090` não conecta hoje, embora o README diga que sim (decisão 7).
- `http` com outro nome (`http://192.168.0.10`) não é contexto seguro: não há Web Locks e o cookie é recusado. Só com HTTPS.
- Só a versão instalada de cada navegador foi testada, e não as duas últimas do RNF-02. O Safari, fora do RNF-02, recusa
  cookie `Secure` em `http://localhost`.

**Fontes oficiais:** [Angular, CSP e Trusted Types](https://angular.dev/best-practices/security#content-security-policy);
[Angular, opções do `fetch`](https://angular.dev/guide/http/making-requests);
[MDN, `Set-Cookie`](https://developer.mozilla.org/docs/Web/HTTP/Reference/Headers/Set-Cookie),
[Web Locks](https://developer.mozilla.org/docs/Web/API/Web_Locks_API) e
[contextos seguros](https://developer.mozilla.org/docs/Web/Security/Secure_Contexts);
[Firefox, bug 1618113](https://bugzilla.mozilla.org/show_bug.cgi?id=1618113);
[Nginx, `sub_filter`](https://nginx.org/en/docs/http/ngx_http_sub_module.html),
[`$request_id`](https://nginx.org/en/docs/http/ngx_http_core_module.html#var_request_id) e
[`proxy_pass`](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass);
[OWASP, redirecionamentos](https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html).

## Fora de escopo

- Login com Google, recuperação de senha, confirmação de e-mail, exclusão de conta e AWS.
- Lista de sessões abertas, "sair de todos os aparelhos" e troca de senha: o auth não tem.
- Mudar qualquer coisa em `../renda-fixa-api` ou `../renda-fixa-auth` (D-01).
- Levar a carteira antiga para uma conta: a migração da API recusa, e quem apaga é a pessoa.

## Decisões citadas

**Nova:** D-18 (sessão no navegador). **Revistas:** D-03 (`core/session`, `features/conta`), D-04 (a sessão não é um
SignalStore), D-05 (dois contratos), D-06 (401 e 503), D-09 (rotas de conta), D-13 (duas contas, Nginx no ponta a ponta), D-15
(proxy do login, IP real, CSP), D-16 (stack com login). Citadas sem mudar: D-01, D-07, D-08, D-10, D-11, D-14.

## Dependências npm autorizadas

Nenhuma. Web Locks, BroadcastChannel e `keepalive` são do navegador; o tipo do contrato do auth sai do `openapi-typescript`,
que já existe.

## Decisões do Matheus

Tomadas em 25/12/2026, na aprovação da spec. Mudar uma delas exige registrar aqui a nova data e o motivo.

1. **Telas públicas: Apresentação, Sobre o projeto e CDI e inflação** (P4), além de Entrar, Criar conta e "Página não
   encontrada". As cotações são públicas na API e iguais para todos, e quem visita vê uma tela de verdade sem criar conta.
   Descartada: só Apresentação e Sobre, que esconderia sem ganho dados que a API entrega a qualquer um.
2. **A conta de demonstração aparece só no README** (P10). A imagem do front é a mesma em qualquer ambiente e não sabe se a conta
   existe. Descartada: mostrá-la na tela de entrada, ligada por variável do contêiner.
3. **O formulário interrompido fica na memória da aba e volta para a mesma conta** (P6). A tela de entrada diz que aquilo ainda não
   foi salvo e como recuperar. Outra conta, saída, recarga ou 30 minutos descartam. Se havia um envio sem resposta, a tela pede para
   conferir antes de salvar de novo, porque depósito não tem exclusão. **É uma exceção aceita à regra de limpar da memória tudo o
   que é da conta anterior:** fica só o que a pessoa digitou, nunca dado vindo da API. Descartadas: entrar num diálogo sobre o
   formulário, que deixaria a tela da conta visível depois de a sessão acabar, e só avisar que o preenchido se perdeu.
4. **Entrar e Criar conta têm uma coluna central, com a senha digitada uma vez e "Mostrar senha"** (P5), como descrito abaixo.
   Descartadas: "Repita a senha", redundante quando a pessoa pode ver a senha, e duas colunas em 1280 px, que daria dois assuntos à
   tela.
5. **Nenhuma dependência npm nova.** Descartada: uma biblioteca de autenticação OIDC, que não serve ao contrato do auth.
6. **A CSP usa um nonce por resposta, posto pelo Nginx no `index.html`** (P8). É o que a documentação do Angular indica, e foi
   provado em todas as telas. Custo aceito: o `index.html` deixa de ter `ETag` e é baixado inteiro a cada visita. Descartada:
   `style-src 'unsafe-inline'`, com que um estilo injetado passaria a valer.
7. **O Compose continua publicando só `127.0.0.1`, e o README é corrigido** (P2, P10): `http://[::1]:8090` sai da lista de endereços.
   `localhost` funciona nos quatro navegadores. Descartada: publicar também `[::1]`, que pode impedir a stack de subir onde o IPv6
   está desligado (não testado).
8. **"Sair" fica num botão "Conta" no cabeçalho, que abre um painel com o e-mail** (P6). Mostra em qual conta a pessoa está sem gastar
   largura, e é igual em 1280 e 390 px. Descartada: e-mail e "Sair" sempre visíveis, que não cabem em 390 px ao lado da marca.
9. **"Começar agora", na Apresentação, leva a `/criar-conta`** (P5), e quem já está dentro cai na Início. "Abrir o Rende" continua em
   `/inicio`. Os passos da Apresentação passam a citar a conta: "Você cria uma conta com e-mail e senha." Descartada: continuar em
   `/inicio`, que mandaria quem é novo para "Entre na sua conta".
10. **O `npm start` aponta para uma stack deste repositório, `rende-dev`,** com a API e o login na porta 18082 (P2). Nada do front
    grava nos dados do Matheus. Um segundo proxy continua apontando para as portas 8080 e 8082. Descartada: apontar o padrão para
    elas.

Tomadas em 26/12/2026, depois das revisões da implementação. As três completam a decisão 3, sem mudá-la:

11. **O título da aba continua com o nome do investimento.** Ajuda quem usa leitor de tela ou tem várias abas. Custo aceito: o nome
    fica no histórico do navegador depois de sair, sem valor nenhum, e o endereço responde 404 para outra conta. Descartada: um
    título fixo.
12. **Cadastro que parou no meio: a tela de entrada diz que o investimento foi salvo.** Sem isso, a pessoa podia cadastrá-lo de novo.
    Os textos, do Matheus, estão na tabela de estados. Valem só para a tela de entrada: o aviso da Início na troca de conta não muda.
13. **Formulário recuperado com envio sem resposta: o aviso ganha um link que abre a lista certa em outra aba** (Meus investimentos,
    Depósitos ou o investimento editado), com `rel="noopener"` e o texto do link dizendo que abre em outra aba. Conferir na mesma aba
    apagava o que tinha sido recuperado.

Tomadas em 26/12/2026, no fechamento da fase:

14. **O critério do gerenciador de senhas cobre o que está no nosso controle:** o formulário com os atributos padrão, colar permitido e
    "Mostrar senha", já provado pelo T-393. Oferecer guardar e preencher é do navegador e fica fora do critério. O nono critério do
    ROADMAP e o CA-41 dizem isso. O comportamento de um gerenciador real continua sem prova: o teste manual está na
    `VALIDACAO-W8.md`, e conferir o preenchimento depois de sair, sem recarregar a página, é pendência de baixa prioridade.
15. **Os casos raros do prazo vencido sem aviso são risco aceito,** inclusive o primeiro clique perdido (O1 da `VALIDACAO-W8.md`). A
    lista está em "Riscos aceitos".

## Desenho das telas (decisão 4)

As duas usam uma variante própria do cabeçalho público, sem as abas e sem os links da Apresentação: a marca, que leva à
Apresentação, e à direita o link para a outra tela.

```
1280 px                                                390 px
┌──────────────────────────────────────────────┐      ┌──────────────────────────┐
│ Rende +                         Criar conta  │      │ Rende +     Criar conta  │
│                                              │      │                          │
│            Entre na sua conta                │      │ Entre na sua conta       │
│            [aviso, quando houver]            │      │ [aviso, quando houver]   │
│            E-mail                            │      │ E-mail                   │
│            ┌──────────────────────────┐      │      │ ┌──────────────────────┐ │
│            └──────────────────────────┘      │      │ └──────────────────────┘ │
│            Senha                             │      │ Senha                    │
│            ┌────────────────┬─────────┐      │      │ ┌─────────────┬────────┐ │
│            │                │ Mostrar │      │      │ │             │Mostrar │ │
│            └────────────────┴─────────┘      │      │ └─────────────┴────────┘ │
│            [          Entrar          ]      │      │ [        Entrar        ] │
│            Ainda não tem conta? Criar conta  │      │ Ainda não tem conta?     │
│                                              │      │ Criar conta              │
└──────────────────────────────────────────────┘      └──────────────────────────┘
```

- **Medidas.** Coluna de `--auth-column-max` (26rem, token novo), centralizada, com o topo a `--space-7` do cabeçalho. Em
  390 px ocupa a largura menos a margem da página. Botão principal na largura da coluna. Alvos de pelo menos `--touch-min`.
  Sem cartão em volta e sem barra de abas embaixo.
- **Criar conta** tem a mesma estrutura: `<h1>` "Crie sua conta", os mesmos dois campos, a dica da senha "Pelo menos 15
  caracteres. Uma frase que só você conhece funciona bem.", a linha "Ainda não dá para recuperar a senha. Guarde a sua num
  gerenciador de senhas.", o botão "Criar conta" e o link "Já tem conta? Entrar".
- **Entrar** tem, abaixo do link, em texto secundário: "Ainda não dá para recuperar a senha."
- **Entre as duas telas,** o e-mail digitado e o endereço de volta acompanham a pessoa. A senha não. O endereço só vale para quem
  entra: criar conta leva sempre à Início, porque uma conta nova não tem o investimento do endereço.

| Estado | O que aparece |
|---|---|
| Conferindo a sessão | nada por 300 ms; depois, um esqueleto neutro e "Só um momento…" (`role="status"`). Quem já está dentro vai direto para o app |
| Login fora do ar ao abrir | no lugar do formulário, o aviso de "Não deu para conferir a entrada", abaixo |
| Vazio | campos em branco. O foco vai ao `<h1>`, como em toda troca de tela, e não ao primeiro campo |
| Campo inválido | erro no campo, foco no primeiro. "Digite o seu e-mail.", "Digite a sua senha."; em criar conta, "A senha precisa ter pelo menos 15 caracteres." |
| Enviando | botão em `loading`, campos editáveis, segundo envio não sai. Depois de 15 s: "Está demorando mais que o normal. Continue nesta tela." |
| Trava ocupada por 15 s | nada foi enviado. Entrar: o texto de "Sem resposta ao entrar". Criar conta: "Não conseguimos criar a sua conta agora. Nada foi enviado: tente de novo." |
| E-mail ou senha errados (401) | aviso no topo com a mensagem do auth, que já fala do bloqueio, e o foco nele. Os dois campos continuam preenchidos e nenhum é marcado, porque não se sabe qual está errado |
| Erro do servidor num campo (400) | a mensagem em cada campo de `fields`, foco no primeiro |
| Já existe conta (409) | a mensagem no campo do e-mail, com o link "Entrar com este e-mail" logo abaixo |
| Cadastro fechado (403) | aviso no topo com a mensagem do auth. O formulário continua |
| Muitas tentativas (429) | entrar: a mensagem do auth no topo. Criar conta: "Muitas tentativas em pouco tempo. Sua conta não foi criada. Espere um minuto e tente de novo.", porque o cadastro recusado também conta no limite |
| Sem resposta, 5xx ou 403 de outro site, ao entrar | "Não conseguimos entrar agora. Espere um pouco e tente de novo." |
| Sem resposta ou 5xx ao criar | "Não tivemos resposta. A conta pode ter sido criada: tente entrar com este e-mail e esta senha antes de criar de novo.", com o link "Entrar" |
| Sessão terminou | só se esta aba esteve dentro. Aviso de informação em Entrar: "Sua sessão terminou. Entre de novo para continuar." Com formulário interrompido, soma: "O que você preencheu em Registrar depósito ainda não foi salvo. Entre com a mesma conta em até 30 minutos, sem recarregar a página, para continuar de onde parou." Se havia envio sem resposta, soma no lugar: "Não sabemos se o que você enviou em Registrar depósito foi salvo. Entre com a mesma conta para conferir." |
| Sessão terminou no cadastro, com o investimento já salvo (decisão 12) | Se o investimento do cadastro já foi salvo, o aviso inteiro é "Sua sessão terminou. O investimento foi salvo, mas o depósito não. Entre para registrá-lo." ou, com o depósito sem resposta, "Sua sessão terminou. O investimento foi salvo. Entre para conferir o depósito." |
| Prazo vencido, com o investimento já salvo (decisão 12) | o aviso inteiro vira "O investimento foi salvo, mas o depósito não. Entre para registrá-lo de novo." ou, com o depósito sem resposta, "O investimento foi salvo. Entre e confira em Depósitos antes de registrar de novo." |
| Saída ou descarte, com o investimento já salvo (decisão 12) | nesta aba ou em outra: "Você saiu da sua conta. O investimento foi salvo, mas o depósito não." ou, com o depósito sem resposta, "Você saiu da sua conta. O investimento foi salvo. Confira em Depósitos antes de registrar de novo." Se o descarte veio de uma sessão perdida, e não de uma saída, começa por "Sua sessão terminou." e segue igual. |
| Prazo vencido | o aviso troca sozinho: "O que você tinha preenchido em Registrar depósito foi descartado depois de 30 minutos.", com anúncio `polite`, porque o `rf-notice` só anuncia ao nascer |
| Saiu | "Você saiu da sua conta." Se foi em outra aba e havia formulário preenchido, soma: "O que você tinha preenchido em Registrar depósito foi descartado." |
| Descartado com envio sem resposta | nos dois casos acima, e também ao sair nesta aba, no lugar do texto de descarte: "Não sabemos se o que você enviou em Registrar depósito foi salvo. Confira em Depósitos antes de registrar de novo." (no cadastro, "em Meus investimentos antes de cadastrar de novo"; na edição, "Confira o investimento antes de salvar de novo") |
| Entrou em outra aba | com os campos em branco, a tela segue sozinha para o app. Com algo digitado: "Você já entrou em outra aba." e o botão "Continuar" |
| Endereço sem contexto seguro | "Por segurança, só dá para entrar abrindo o Rende por localhost ou por um endereço que comece com https://.", com o formulário desligado |

**Conta e Sair** (decisão 8). Botão "Conta" à direita do cabeçalho, com `aria-expanded`. Abre um painel abaixo dele com o
e-mail inteiro, que quebra linha se preciso, e o botão "Sair". Esc, clique fora, troca de tela ou o Tab saindo do painel fecham, e o
Esc devolve o foco ao botão. **Enquanto a saída está em andamento o painel não fecha,** "Sair" fica em `loading`, e uma falha
aparece ali com `role="alert"` e foco. A saída pedida nesta aba leva sempre a `/entrar`, com o aviso, mesmo a partir de uma tela
pública.

O botão fica sempre na linha da marca. Até a largura em que marca, quatro abas e "Conta" cabem juntas, as abas ficam na linha de
baixo; a ordem do Tab é marca, abas e "Conta". Fora da conta, nas telas públicas com abas, no lugar dele há o link "Entrar", e a
marca leva à Apresentação. Enquanto não se sabe, o espaço fica reservado, sem texto.

**Não deu para conferir a entrada.** Ao abrir uma tela protegida, Entrar ou Criar conta sem resposta do login, o endereço não muda, o
formulário de entrada não aparece, e o conteúdo é um `<h1>` "Não deu para abrir agora" com o aviso de erro: "Não conseguimos
conferir a sua entrada agora. Se você já tem conta, seus dados continuam salvos.", com "Tentar de novo". Se a resposta for que a
pessoa está fora, ela vai para `/entrar?voltar=`, ou o formulário aparece, se já estava nele. Quando o conteúdo volta, o foco vai
ao `<h1>` dele.

**A conta mudou em outra aba.** Na Início, aviso de informação anunciado, com o foco no `<h1>`: "Você entrou com outra conta em
outra aba. Esta aba agora mostra a conta <e-mail>." Se havia formulário preenchido nesta aba, soma "O que você tinha
preenchido em <tela>, na outra conta, foi descartado." ou, com envio sem resposta, "Não sabemos se o que você enviou em <tela>, na
outra conta, foi salvo."

## Como a sessão funciona

Esta seção é a fonte para P3, P4 e P6.

**Estados.** `resuming` (conferindo), `active` (dentro, com a conta e o token), `signed-out` (fora) e `unavailable` (não deu para
saber). Depois de `active`, uma falha passageira é erro do pedido, e a tela fica. Só há duas exceções, em que a aba já não sabe de
quem é a sessão e o conteúdo não pode ficar à vista: outra aba entrou com outra conta, e a página voltou do histórico.

**Token.** Num campo privado do serviço, sem signal público, sem `localStorage`, `sessionStorage`, `IndexedDB`, `history.state`,
URL, log nem BroadcastChannel. O interceptor só o anexa quando o pedido é da mesma origem **e** o caminho é
`/api/Assets`, `/api/Positions` ou `/api/Portfolio`. Um teste confere essa lista com as operações `Bearer` do snapshot.

**Uma operação por vez.** Entrar, criar conta, renovar e sair mexem no cookie, então as quatro rodam sob a mesma trava exclusiva
do navegador (`navigator.locks`, nome `rende-sessao`), que vale entre abas. Na mesma aba, pedidos simultâneos dividem uma só
renovação. Quem espera a trava por mais de 15 s desiste sem ter enviado nada.

**Renovação** (`POST /api/auth/refresh`, com `keepalive: true`):

| Resposta | O que acontece |
|---|---|
| 200, mesma conta | troca o token |
| 200, outra conta (`user.id` diferente) | troca de conta: encerra a anterior e abre a nova na Início |
| 401 | **a única resposta que encerra a sessão** |
| 409 | espera e tenta de novo com o cookie atual: até 5 tentativas (500, 1000, 1500 e 2000 ms, mais até 250 ms aleatórios), dentro da mesma trava. Nenhuma tentativa começa depois de 8 s de relógio desde o primeiro envio: o auth tolera o token antigo por 10 s, e repetir depois disso revogaria a sessão. Acabaram as tentativas: falha passageira |
| 429 | falha passageira; nova renovação só depois do `Retry-After` |
| 403, 5xx, rede | falha passageira, **sem repetir sozinha** |

- A tela desiste de esperar em 15 s, mas o pedido **não é abortado**, porque o cookie novo pode chegar depois. A trava só é
  solta quando ele termina (o Nginx corta em 60 s), e uma resposta tardia ainda vale.
- Renovar, entrar, criar conta e sair ficam fora do `networkRetryInterceptor`, que repete e aborta em 15 s.
- Não há renovação por relógio: a sessão renova quando a API responde 401. Assim, um relógio errado não cria laço.

**401 da API.** Se o token do pedido já não é o atual, repete com o atual. Senão, renova uma vez e repete, inclusive escrita: a
API recusa antes de ler o corpo. A repetição só acontece na mesma geração: o POST de uma conta nunca sai com o token de outra. Um segundo 401 é falha passageira, e a sessão continua. **503 da API** com envelope: a mensagem
dela aparece, e a sessão continua.

**Falha passageira num pedido.** Leitura: "Não conseguimos confirmar o seu acesso agora. Espere um pouco e tente de novo." Escrita:
"Não conseguimos confirmar o seu acesso agora. Nada foi salvo: espere um pouco e tente de novo." Exclusão: "…O investimento não foi
excluído: espere um pouco e tente de novo." Como causa da falha parcial do cadastro, em que o investimento já foi salvo, só "Não
conseguimos confirmar o seu acesso agora. Espere um pouco." É um erro próprio, e não o de
conexão, que diria "Não tivemos resposta", o que seria falso.

**Fim da sessão e troca de conta.** Nesta ordem, em cada aba:

1. o token e a conta somem, e a "geração" da sessão muda. Todo pedido **às rotas da carteira** da geração anterior é cancelado e
   nunca mais emite, nem dado nem erro, nem escrita que terminaria navegando. As rotas públicas não entram nisso;
2. se a sessão se perdeu (não numa saída), o formulário aberto entrega o que foi digitado e se havia um envio sem resposta
   (decisão 3);
3. o `<router-outlet>` sai da tela, o que destrói os componentes, e com eles os `httpResource`. Ele é chaveado pela geração, então
   ir de uma conta a outra o recria mesmo sem passar por outro estado e mesmo na mesma rota. **Só nas rotas protegidas:** numa
   pública a chave é constante, e a página fica como está;
4. quem guarda dado da conta se limpa: `PortfolioStore`, diálogos abertos e o texto do `LiveAnnouncer`, que é limpo de novo quando
   alguém entra (QA-W8-03);
5. telas protegidas vão para `/entrar`, ou para a Início, na troca de conta; as públicas ficam.

**Entre abas** (BroadcastChannel `rende-sessao`). As mensagens saem ainda dentro da trava. Levam o `user.id`, a hora do envio e, em
`ended`, o motivo (`signed-out` ou `lost`); nunca token, e-mail nem dado da carteira. Só quem recebeu a resposta do servidor
(204 da saída, 401 da renovação, 200 de entrar ou criar conta) avisa. Quem descobre uma troca de conta pela renovação não avisa, e
quem recebe um aviso não o repete.

| A aba está | recebe `started` | recebe `ended` |
|---|---|---|
| dentro, com a mesma conta | nada | encerra com o mesmo motivo. `lost` guarda o formulário; `signed-out` descarta e diz. Ignora se for anterior ao começo da sessão dela |
| dentro, com outra conta | limpa tudo **antes** de renovar. Deu certo: Início da conta nova, com o aviso. Falha passageira: `unavailable`, sem conteúdo | ignora: é de outra conta |
| fora | retoma e entra, se nada foi digitado; senão, mostra "Você já entrou em outra aba." | tira esse aviso, se for da conta que entrou, e mantém o digitado (QA-W8-01). `signed-out` descarta o formulário guardado dessa conta |
| conferindo ou `unavailable` | `unavailable` tenta de novo | nada |

- **Voltar do histórico:** uma página guardada no cache do navegador não recebe esses avisos. O conteúdo é escondido já no
  `pagehide`, direto no DOM, e no `pageshow` com `persisted` a sessão renova antes de mostrá-lo. Mesma conta: reaparece como
  estava. Falha passageira: continua escondido, sem ser destruído, com o aviso e "Tentar de novo". 401: não dá para saber se foi
  perda ou saída em outra aba, então o formulário é descartado, com o aviso.
- **`history.state`:** o rascunho do depósito e as confirmações de escrita passam a levar o id da conta, e quem lê ignora o de
  outra. O "Voltar" depois de trocar de conta não mostra nada da anterior. O rascunho leva também uma marca da sessão desta aba, só
  na memória: depois de sair, ou de recarregar, ele não volta nem na mesma conta (QA-W8-02).
- **Carteira de outra conta por endereço:** a API responde o mesmo 404 de um investimento que não existe.

**Sair** (`POST /api/auth/logout`, com `keepalive`). Só o 204 encerra. 429: "Muitas tentativas em pouco tempo. Você continua na
sua conta: espere um minuto e tente sair de novo." Outra falha, sem resposta ou trava ocupada por 15 s: "Não conseguimos confirmar a
saída. Considere que a sua conta continua aberta neste navegador e tente de novo." O aviso aparece no painel "Conta". Depois da saída, o token
de acesso já emitido ainda vale na API por até 15 minutos, mas ninguém mais o tem.

**Endereço de volta** (`/entrar?voltar=/depositos/novo`). Regras, numa função pura:

- só texto que começa com uma única `/`, sem `\`, sem caractere de controle e com até 2000 caracteres;
- interpretado com `new URL(valor, origem)`, a origem precisa ser a mesma;
- o primeiro segmento, lido **depois** do `new URL` (que resolve `..` e `%2e%2e`), precisa ser uma rota conhecida do app: `inicio`, `investimentos`, `depositos`, `cdi-e-inflacao` ou
  `sobre-o-projeto`. Assim `/entrar`, `/criar-conta` e `/api` não voltam;
- só o caminho e a consulta seguem, sempre pelo `Router`, nunca por `location`. Qualquer outra coisa vira `/inicio`.

Se a sessão se perdeu e quem entra é **outra** conta, o endereço é ignorado e a pessoa cai na Início, sem saber do formulário que
a conta anterior deixou. Quem saiu por vontade
própria não leva endereço de volta.

## Implementação

Do P2 ao P6, `e2e:api` e as jornadas do smoke ficam vermelhos contra a API nova, porque ninguém entra. São as únicas falhas
aceitas, e o P7 as fecha. `test:e2e` e `smoke -- --http` ficam verdes em todos os passos.

### P1 — Contratos

- Snapshot da API pela imagem `6236c39…` e, novo, o do auth em `openapi/renda-fixa-auth.json`, da imagem `3764ab4…` em
  `Development` (`/openapi/v1.json`). Os comandos do contêiner avulso ficam no topo de `scripts/api-snapshot.mjs`, que passa a
  aceitar o destino.
- Tipos em `src/app/api/schema.ts` e `src/app/api/auth-schema.ts`; `api:types` e `api:types:check` tratam os dois.
- `auth-schema.ts` entra nos arquivos ignorados do ESLint e do `.prettierignore`, que hoje citam só o `schema.ts`.
- `CLAUDE.md`: "Tipos do contrato só de `src/app/api/`, gerados".

**Aceite:** o diff do snapshot da API só tem 401, 503 e `security`. Lint, formatação, tipos, Vitest e build verdes.

### P2 — Nginx e Composes

**`nginx/default.conf.template`:** variável `RENDE_AUTH_URL` (padrão `http://auth:8080`, no `Dockerfile` e no
`NGINX_ENVSUBST_FILTER`); `location ^~ /api/auth/` e `location = /api/auth` para o auth, com a mesma recusa de outro site; o
resto de `/api/` continua na API. O JWKS e o OpenAPI do auth não têm rota. Nos `location` de `/api`, um `map` sobre o
`$request_uri` recusa com 400 um caminho com `%2f`, `%5c`, `%2e` ou segmento `.`/`..`: o Nginx escolhe a rota pelo caminho
decodificado, mas repassa o original. A consulta não entra na regra.

**`docker-compose.yml`:**

- `auth-db` (sem porta, volume `auth-db-data`), `auth-migrator` (`platform: linux/amd64`, roda uma vez) e `auth` (sem porta,
  volume `auth-signing-key`, cadastro ligado, geração da chave, conta de demonstração), pelo SHA em `RENDE_AUTH_TAG`;
- `Auth__JwksUrl: http://auth:8080/.well-known/jwks.json` na API;
- rede nova `borda`, com o `web` em IP fixo. `api` e `auth` ficam na `default` e na `borda`; o `web`, só na `borda`, e por isso
  não alcança os bancos;
- `ForwardedHeaders__KnownNetworks__0: '<IP do web>/32'` na API e no auth. Nunca a sub-rede;
- `RateLimiting__*` do auth por variável, com os padrões dele.

O smoke usa o mesmo arquivo com outro projeto, então a rede vem de variáveis, e os scripts passam as deles:

| Projeto | `RENDE_SUBNET` | `RENDE_IP_RANGE` | `RENDE_WEB_IP` |
|---|---|---|---|
| `rende` (padrão) | `10.213.98.0/28` | `10.213.98.0/29` | `10.213.98.10` |
| `rende-smoke` | `10.213.98.16/28` | `10.213.98.16/29` | `10.213.98.26` |
| `rende-e2e` | `10.213.98.32/28` | `10.213.98.32/29` | `10.213.98.42` |
| `rende-e2e-rnf05` | `10.213.98.48/28` | `10.213.98.48/29` | `10.213.98.58` |
| `rende-dev` | `10.213.98.64/28` | `10.213.98.64/29` | `10.213.98.74` |

O `ip_range` impede o Docker de dar o IP do `web` a outro contêiner (provado).

**`e2e/compose.yml`:** os mesmos serviços, sem volume nomeado, com limites altos, e um `web` com a imagem base do `Dockerfile`, o
`nginx.conf` e o template do repositório, as mesmas variáveis do `Dockerfile` e `dist/renda-fixa-web/browser` montado só para
leitura. Um teste prende a imagem e as variáveis às do `Dockerfile`. A porta 18080 passa a ser a **dele**; API e auth
não têm porta. O `scripts/e2e-api.mjs` define `RENDE_APP_URL=http://127.0.0.1:18080`, que já existe para o smoke: o
Playwright usa o app do Nginx de verdade, com a CSP e o proxy reais. O `serve-static.mjs` fica só para os projetos sem API.

**`rende-dev`:** `npm run dev:stack` e `dev:stack:down` sobem e derrubam a stack do ponta a ponta com o próprio login, na porta
18082, para desenvolver, conferir telas e fazer QA sem tocar na API do Matheus. Não exige o build: o script cria a pasta do
`dist` se ela faltar. `proxy.conf.json` passa a mandar tudo para ela;
`proxy.api-local.conf.json` aponta para a API (8080) e o login (8082) do Compose da API.

**`scripts/api-sha.mjs`** confere também o SHA do auth nos dois Composes, sem o imprimir: os workflows usam a saída inteira como o
SHA da API.

**Testes da imagem que a F18 muda:** `e2e/imagem/proxy.spec.ts`, `outro-site.spec.ts` e `cabecalhos.spec.ts` esperam 200 e 400 sem
token. Passam a esperar 401 sem token e a repetir o 200 e o 400 com uma conta criada por `/api/auth/register`.

**Aceite:** `docker compose config` válido nos dois arquivos; `smoke -- --http` verde; T-346 a T-353.

### P3 — Sessão (`core/session`)

`session.ts` (estado e as quatro operações), `auth-api.ts`, `session-lock.ts`, `session-channel.ts` e
`session.interceptor.ts`, como descrito em "Como a sessão funciona".

- `provideHttpClient(withInterceptors([apiEnvelopeInterceptor, sessionInterceptor, networkRetryInterceptor]))`: a sessão vê o
  401 cru, e cada repetição passa de novo pelo prazo e pela repetição de rede.
- Um `HttpContextToken` tira os pedidos de `/api/auth/` da sessão e do `networkRetryInterceptor`.
- Pedido da carteira de geração antiga: `takeUntil` na troca de geração, seguido de `NEVER`. Um `EMPTY` faria `firstValueFrom`
  rejeitar e a tela antiga reagir. Pedido a `/api/Indexes` não é tocado, porque a tela pública continua aberta.
- **Destino de cada escrita:** quando a sessão acaba, o interceptor registra se a última escrita foi recusada com 401 (nada foi
  gravado) ou ficou sem resposta. A página não tem como saber, porque nos dois casos o pedido nunca emite. O formulário
  interrompido lê isso (P6).
- `api-error.ts`: a mensagem do envelope vale também no 503. Os outros 5xx continuam com a mensagem genérica. O `ApiError` ganha a
  marca de falha de acesso.
- `write-error-message.ts`: hoje tudo o que não é 400, 404, 409 ou 429 vira a mensagem genérica. As cinco operações passam a
  mostrar a mensagem da API no 503 e o texto de escrita da falha passageira, inclusive como causa da falha parcial do cadastro.

**Aceite:** T-354 a T-369, com trava, canal e relógio falsos. `core` acima de 80% de cobertura.

### P4 — Rotas, porta e limpeza

- **`session.guard.ts`:** `accountGuard` nas rotas `inicio`, `investimentos` e `depositos` espera a retomada. `signed-out` leva a
  `/entrar?voltar=`; `active` e `unavailable` deixam passar. `guestGuard` em `/entrar` e `/criar-conta` manda para o app quem já
  está dentro. As duas rotas nascem aqui com uma página mínima, que o P5 substitui.
- **Porta no shell:** o `<router-outlet>` das rotas protegidas só existe com `active` e é chaveado pela geração (`@for` com
  `track`). Nas públicas a chave é constante. Com `resuming` há o esqueleto depois de
  300 ms, e com `unavailable`, o aviso com "Tentar de novo". Quando o outlet volta, o Angular cria de novo o componente da rota
  (conferido no código do `RouterOutlet` 22.3.3; um teste fixa isso).
- A retomada começa junto com o app em toda rota menos `/`, sem segurar as públicas. Quem entra por `/` a dispara na primeira
  navegação para qualquer outra tela, inclusive as públicas.
- **Fixture da sessão simulada:** sem ele, os specs sem API que abrem `/inicio`, `/investimentos` ou `/depositos` cairiam em
  `unavailable`. Ele é criado aqui, antes da porta: responde a renovação com uma conta de mentira, e esses specs passam a usá-lo. O
  T-317 (`imagem-sem-api`) passa a parar só a API e a entrar antes.
- **`return-url.ts`** e a limpeza do fim da sessão. O `PortfolioStore` se inscreve na sessão, e não o contrário, para continuar
  fora do bundle inicial.
- Id da conta no `history.state` de rascunhos e confirmações.
- **Foco:** o `RouteFocus` ignora trocas no mesmo caminho. Quando o outlet volta sem navegação, a porta leva o foco ao `<h1>`.
- Um teste lista todo `providedIn: 'root'` de `src/app` e falha se aparecer um que não esteja classificado como "sem dado da
  conta" ou "limpo no fim da sessão".

**Aceite:** T-370 a T-382. O bundle inicial cresce no máximo 10 KB gzip.

### P5 — Telas de entrar e de criar conta (`features/conta`)

- `sign-in-page` e `sign-up-page`, com Signal Forms, e os estados da tabela do desenho.
- **Cabeçalho:** `publicLayout` deixa de ser sim ou não e ganha a variante das telas de conta. O `startsOnPublicLayout` passa a
  reconhecer `/entrar` e `/criar-conta`, para o primeiro quadro já nascer sem as abas.
- **Apresentação** (decisão 9): "Começar agora" leva a `/criar-conta`, e os passos citam a conta.
- **`rf-field`** ganha um espaço no fim do campo para um botão (`rfFieldAction`). O "Mostrar senha" é um `<button type="button">`
  com o texto "Mostrar" ou "Ocultar" e o nome acessível "Mostrar senha" ou "Ocultar senha", que troca o `type` do `<input>` sem
  perder foco nem conteúdo. Volta a esconder ao enviar. História no Storybook.
- **Gerenciador de senhas:** `<form novalidate>` de verdade (sem o `novalidate`, o balão do navegador toma o lugar do nosso erro), `name="email"` e `name="password"`, `type="email"`,
  `autocomplete="username"`, `current-password` em entrar e `new-password` em criar conta, sem bloquear colar e sem `maxlength`.
- **Senha:** em criar conta, mínimo de 15 e máximo de 128 **caracteres**, contados por ponto de código (`[...senha].length`);
  passar do máximo dá erro, nunca corta. Em entrar, só exige preenchida, porque a regra pode mudar. O resto da regra (igual ao
  e-mail, senha comum) é do servidor.
- O botão de mostrar senha do Edge (`::-ms-reveal`) fica escondido, para não haver dois.
- Depois de entrar, a senha é apagada do modelo do formulário.

**Aceite:** T-383 a T-394 e verificação visual das duas telas, nos estados da tabela, em 1280 e 390 px.

### P6 — Conta, Sair e o formulário interrompido

- Botão "Conta" e painel em `core/layout/account-menu`; link "Entrar" para quem está fora; cabeçalho conferido também em 700 px.
- **Formulário interrompido** (decisão 3), em `core/session/interrupted-form.ts`: cadastro, edição e depósito
  informam o nome da tela, o endereço e o que foi digitado; o destino do envio vem do interceptor (P3). Guardado em memória com o id da conta;
  o aviso da tela de entrada também sai da memória, e não do `history.state`, que sobrevive à recarga. Volta uma vez só, na mesma
  tela. Nada é enviado sozinho.
- **O aviso na volta:** sem envio pendente, "Recuperamos o que você tinha preenchido. Confira e salve." Com envio sem resposta,
  "Recuperamos o que você tinha preenchido. O envio anterior ficou sem resposta: ", seguido de "confira em Meus investimentos se ele
  já aparece antes de salvar de novo." (cadastro), "confira em Depósitos se ele já aparece antes de registrar de novo." (depósito) ou
  "confira o investimento antes de salvar de novo." (edição). Com envio sem resposta, o aviso traz também um link que abre em outra
  aba (decisão 13): "Abrir Meus investimentos em outra aba", "Abrir Depósitos em outra aba" ou "Abrir o investimento em outra aba".
- **Cadastro que parou no meio:** se o investimento foi salvo e o depósito recebeu 401, o que volta é `/depositos/novo` com aquele
  investimento, o valor e a data, e não o cadastro, que duplicaria o investimento: "O investimento foi salvo. Falta registrar o
  depósito." Se o depósito ficou sem resposta, inclusive na tela "Investimento salvo", é a mesma tela com o aviso de conferir em
  Depósitos.

**Aceite:** T-395 a T-404 e verificação visual do painel e dos avisos.

### P7 — Ponta a ponta com duas contas

- `e2e/support/session.ts`: `signIn(page, conta)` entra pela API do próprio contexto do navegador. **Cada teste entra por conta
  própria.** Um `storageState` compartilhado quebraria, porque o token de renovação muda a cada uso.
- `e2e/support/api.ts` recebe um cliente já com o token (`apiAs(conta)`), que faz a própria entrada, separada da do navegador. O
  `rnf-05.spec.ts` grava com ele e mede a Início contando a retomada.
- Contas A e B, criadas no `api-pronta`. Os dados de hoje são da A.
- O ponta a ponta atual muda só na entrada; nenhuma conferência existente sai. A J-01 começa criando a conta e a J-02, entrando.
- **Projetos do Playwright:** `conta` (`e2e/conta/`, depois de `escritas`, em Chromium), `conta-firefox` (T-405, T-420 e T-423) e
  `conta-login-parado` (T-415, sozinho e por último, porque para o contêiner do auth). As pastas entram em `WITHOUT_API_STACK`, e
  os projetos, na lista do `scripts/e2e-api.mjs`.
- Atraso e erros raros por `page.route`.

**Aceite:** `test:e2e` e `e2e:api` inteiros verdes, sem falha aceita; T-405 a T-420.

### P8 — Content-Security-Policy completa

```
default-src 'none'; script-src 'self' 'nonce-<N>'; style-src 'self' 'nonce-<N>'; font-src 'self'; img-src 'self';
connect-src 'self'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'; require-trusted-types-for 'script';
trusted-types angular angular#bundler angular#components
```

- `src/index.html` leva `ngCspNonce="__CSP_NONCE__"`, e o Nginx troca o marcador por `$request_id` em cada resposta
  (`sub_filter` com `sub_filter_once off`, no `location /`), o mesmo valor do cabeçalho. O build copia o marcador para o `<style>` e o
  `<script>` embutidos, e o padrão do Nginx trocaria só o primeiro.
- `form-action 'none'`: nenhum formulário do app é enviado pelo navegador. Se o script falhar, a senha não vai parar na URL.
- O `style=` fixo de `rf-monthly-bars.html` vira classe. Um teste recusa `style="` em templates.
- `useBrowserFont200` (`e2e/support/fonte.ts`) usa `addStyleTag`, que a CSP bloqueia: passa a usar `adoptedStyleSheets`. Nenhum
  teste usa `bypassCSP`. `e2e/support/cabecalhos.ts` passa a esperar a política inteira.
- Um fixture automático faz falhar qualquer teste de `e2e:api` e de smoke que registre `securitypolicyviolation`.

**Aceite:** T-421 a T-426. Todas as rotas, com e sem dados, sem violação em Chromium e Firefox.

### P9 — Smoke, `e2e-latest` e workflows

- O smoke entra com uma conta nova e roda J-01 a J-03 contra a imagem publicada. Um passo próprio recria o auth com os limites
  padrão e prova o 429 do login pelo Nginx, com `X-Forwarded-For` forjado.
- `e2e-latest.yml` roda com `RENDE_API_TAG=latest` e `RENDE_AUTH_TAG=latest`; a migração de cada um sai do rótulo da imagem,
  como já é na API.
- `ci.yml` e `release.yml`: `auth` e `auth-migrator` na lista do `pull`, e os logs dos serviços novos. Nenhum log de teste imprime senha, token ou cookie.

**Aceite:** T-427 a T-429; `actionlint` e `zizmor` limpos.

### P10 — README e documentos

- **README**, em "Como rodar": criar conta ou usar a de demonstração (`demo@example.com`, senha `rende-demonstracao`, pública: não
  guarde dados reais nela), e como tirá-la: um `compose.override.yml` que remove as duas chaves (`!reset null`, porque o auth não sobe
  com elas vazias) impede que ela seja **criada**, e uma que já existe precisa ser apagada do `auth-db`, com os comandos de
  "Remover a conta de demonstração" do `EXECUCAO.md` do auth. A carteira dela fica sem dono na API;
  cada conta vê só a própria carteira; não há recuperação de senha; abrir por `localhost` ou `127.0.0.1`, e outro nome só com
  HTTPS; `localhost` em portas diferentes divide o cookie, então dois ambientes ao mesmo tempo usam um `localhost` e o outro
  `127.0.0.1`; quem mudar a sub-rede troca as três variáveis; `down -v` apaga também as contas, e apagar só o volume
  `auth-db-data` deixa as carteiras sem dono para sempre.
- **README**, seção nova, com este texto:

  > ### Atualizar de uma versão sem login
  >
  > A partir desta versão, cada investimento pertence a uma conta. Os que você já cadastrou não têm dono e **não podem ser
  > levados para a versão nova**: a atualização para, sem apagar nada, enquanto eles existirem.
  >
  > 1. Anote o que quiser cadastrar de novo. Para guardar também uma cópia do banco:
  >
  >    ```bash
  >    docker compose exec -T db pg_dump -U fixedincome -d fixedincome -Fc -f //tmp/rende.dump
  >    docker compose cp db:/tmp/rende.dump ./rende-antes-do-login.dump
  >    ```
  >
  >    Escreva `//tmp` com duas barras, como está: no Git Bash, uma só não funciona. **Só siga se o arquivo
  >    `rende-antes-do-login.dump` existir e não estiver vazio.** Ele só serve para a versão antiga.
  > 2. Apague os investimentos e os depósitos. **Não dá para desfazer.**
  >
  >    ```bash
  >    docker compose exec -T db psql -1 -v ON_ERROR_STOP=1 -U fixedincome -d fixedincome -c "DELETE FROM position" -c "DELETE FROM fixed_income_asset"
  >    ```
  >
  > 3. Atualize: `git pull`, `docker compose pull` e `docker compose up -d`.
  > 4. Abra <http://localhost:8090> e crie a sua conta.
  >
  > Se você já atualizou e o `up` falhou com "Ainda há investimentos ou depósitos sem dono", nada foi apagado. Faça os passos 1 e
  > 2 e repita o `up -d`. Para continuar na versão antiga, com os seus dados: `git checkout c219cb8` e suba com
  > `RENDE_WEB_IMAGE=ghcr.io/matheuscardosolazzarini/renda-fixa-web:c219cb8f82ab96ca0e644c0a67c98bcf28fdc942`.
  >
  > Para recuperar a cópia, com a versão antiga no ar. **Isto troca o que estiver no banco pelo que está na cópia:**
  >
  > ```bash
  > docker compose cp ./rende-antes-do-login.dump db:/tmp/rende.dump
  > docker compose exec -T db pg_restore -U fixedincome -d fixedincome --clean --if-exists --single-transaction //tmp/rende.dump
  > ```

- `*.dump` no `.gitignore`: a cópia da carteira fica na raiz do repositório.

- Desenvolvimento no README: `dev:stack`, os dois proxies, `e2e:api` e `smoke` com o login, e o snapshot do auth.
- Diagrama do README, evidência no ROADMAP (com "N testes Vitest" na mesma linha) e ajustes que a implementação trouxer aos
  outros documentos.

**Aceite:** o procedimento de atualização repetido do zero, num projeto próprio, a partir da versão `c219cb8`: com dados, com o
`up` que falha, a volta à versão antiga e a restauração da cópia, no Git Bash e no PowerShell. Com a conta de demonstração já
criada, o procedimento de tirá-la faz a entrada dela responder 401.

## Testes

**Dos critérios de aceite aos testes:** CA-27 T-388, T-405 · CA-28 T-383, T-414 · CA-29 T-384 · CA-30 T-385, T-389 · CA-31 T-370,
T-414 · CA-32 T-374 · CA-33 T-372, T-405 · CA-34 T-373, T-415 · CA-35 T-361, T-415 · CA-36 T-355, T-358 · CA-37 T-396, T-410 · CA-38
T-396 · CA-39 T-366, T-377, T-407, T-411 · CA-40 T-397 a T-401, T-413 · CA-41 T-393 · J-04 T-406, T-410, T-416 · RNF-05 T-430 ·
RNF-06 T-421 a T-425 · RNF-07 T-392, T-420.

| Teste | Passo | O que prova |
|---|---|---|
| T-346 | P2 | `/api/auth/login` chega ao auth e `/api/Assets` à API; `/api/auth` sem barra não expõe a porta interna |
| T-347 | P2 | `/.well-known/jwks.json` e `/openapi/v1.json` não saem pelo Nginx, nem com `%2f`, `%2e` ou `..`; a mesma sequência na consulta passa |
| T-348 | P2 | `cross-site` e `same-site` recebem 403 em `/api/auth/*`; `same-origin` passa |
| T-349 | P2 | só o `web` publica porta, só no loopback, nos dois Composes |
| T-350 | P2 | `KnownNetworks` é o IP do `web` com `/32`, na API e no auth, em cada projeto da tabela |
| T-351 | P2 | o `web` não está na rede dos bancos; o do ponta a ponta usa a imagem e as variáveis do `Dockerfile` |
| T-352 | P2 | os dois Composes fixam os mesmos SHAs da API e do auth; a saída do script é só o da API |
| T-353 | P2 | os cinco projetos têm sub-redes que não se sobrepõem, com o IP do `web` fora do `ip_range` |
| T-354 | P3 | o token só vai aos caminhos `Bearer` do snapshot, na mesma origem; nunca a `/api/auth/`, `/api/Indexes`, `/health` nem a uma URL absoluta ou com `//` |
| T-355 | P3 | dez 401 simultâneos geram uma renovação e dez repetições |
| T-356 | P3 | 401 de um token já trocado repete sem renovar |
| T-357 | P3 | segundo 401 depois de renovar: erro no pedido, sessão ativa |
| T-358 | P3 | POST com 401 é repetido uma vez, com o mesmo corpo; se a renovação trouxe outra conta, não é repetido |
| T-359 | P3 | 409 e depois 200: sessão ativa. Com respostas lentas, nenhuma tentativa começa depois de 8 s |
| T-360 | P3 | cinco 409: falha passageira, sessão ativa |
| T-361 | P3 | rede, 500, 502, 504, 403 e 429: um pedido só, sessão ativa; `Retry-After` respeitado |
| T-362 | P3 | 401 da renovação encerra a sessão; é a única resposta que encerra. Numa aba que nunca esteve dentro, não avisa ninguém |
| T-363 | P3 | 15 s sem resposta: a tela desiste, o pedido não é abortado, a resposta tardia vale |
| T-364 | P3 | as quatro operações pedem a mesma trava exclusiva; espera de 15 s desiste sem enviar |
| T-365 | P3 | renovar e sair usam `keepalive`; nenhuma das quatro passa pela repetição de rede |
| T-366 | P3 | resposta da carteira da geração anterior (dado, erro e escrita) nunca é emitida; a de `/api/Indexes` é |
| T-367 | P3 | renovação com outro `user.id` é troca de conta e não envia `ended` |
| T-368 | P3 | a tabela "Entre abas", célula por célula; mensagens sem token, e-mail nem dado; ninguém repete aviso |
| T-369 | P3 | 503 e falha passageira nas cinco operações de escrita e nas leituras, com o texto certo e a sessão ativa; na falha parcial e na exclusão, o texto próprio |
| T-370 | P4 | rota protegida fora da sessão vai a `/entrar?voltar=` com caminho e consulta |
| T-371 | P4 | rotas públicas abrem sem esperar a sessão; `/` não chama a renovação, e sair dela para uma pública chama; perder a sessão em `/cdi-e-inflacao` não recria a página |
| T-372 | P4 | retomada: nem a tela de entrada nem a protegida aparecem antes da resposta |
| T-373 | P4 | `unavailable` em rota protegida e em `/entrar`: endereço mantido e aviso. "Tentar de novo" com 200 abre a tela pedida, com foco no `<h1>`; com 401, vai para a entrada |
| T-374 | P4 | endereço de volta: casos aceitos e recusados (`//x`, `/\x`, `https:`, `javascript:`, `/%2f/x`, tabulação, `@`, `/api`, `/entrar`, `/inicio/../entrar`, `/inicio/%2e%2e/entrar`, longo) |
| T-375 | P4 | outra conta depois de sessão perdida vai à Início |
| T-376 | P4 | fim da sessão zera o `PortfolioStore`, fecha diálogos e limpa o `LiveAnnouncer` |
| T-377 | P4 | troca direta de A para B, já em `/inicio`, recria o componente, mostra o aviso e leva o foco ao `<h1>` |
| T-378 | P4 | `history.state` de outra conta é ignorado (rascunho e confirmação) |
| T-379 | P4 | todo `providedIn: 'root'` está classificado |
| T-380 | P4 | `pagehide` esconde e `pageshow` só mostra depois de renovar; com 429 e com queda de rede, continua escondido; com 401, encerra e descarta o formulário |
| T-381 | P4 | nada grava em `localStorage`, `sessionStorage` nem `IndexedDB` (ESLint e teste) |
| T-382 | P4 | quem está dentro e abre `/entrar` ou `/criar-conta` vai para o app |
| T-383 | P5 | entrar: vazio, campos inválidos com foco no primeiro, envio único, botão em `loading`, aviso dos 15 s |
| T-384 | P5 | entrar: 401 no topo, com foco, sem marcar campo e sem apagar nada |
| T-385 | P5 | 400 com `fields` nas duas telas: mensagem em cada campo, foco no primeiro |
| T-386 | P5 | entrar: 429, sem resposta, 5xx e trava ocupada, cada um com o seu texto |
| T-387 | P5 | "Entrou em outra aba": campos em branco seguem sozinhos; com algo digitado, aviso e "Continuar" |
| T-388 | P5 | criar conta: sucesso entra direto; 403 com o formulário mantido; com endereço de volta, vai à Início mesmo assim |
| T-389 | P5 | criar conta: 409 no e-mail, com o link que leva o e-mail para Entrar |
| T-390 | P5 | criar conta: 429, sem resposta e 5xx ("pode ter sido criada") e trava ocupada ("Nada foi enviado") |
| T-391 | P5 | cabeçalho das telas de conta certo no primeiro quadro; "Começar agora" e a marca levam ao lugar certo, dentro e fora da conta |
| T-392 | P5 | endereço sem contexto seguro: aviso e formulário desligado |
| T-393 | P5 | `autocomplete`, `name`, `novalidate`, colar e "Mostrar senha" sem perder foco nem conteúdo |
| T-394 | P5 | senha de 15 e de 128 pontos de código com emoji; 129 dá erro sem cortar |
| T-395 | P6 | painel "Conta": teclado, Esc, clique fora, Tab para fora, foco e e-mail longo; não fecha com a saída em andamento |
| T-396 | P6 | saída com 204 leva a `/entrar`, também a partir de tela pública; com 429, 500, sem resposta e trava ocupada a pessoa continua dentro, com o alerta em foco |
| T-397 | P6 | sessão perdida no cadastro, na edição e no depósito: o preenchido volta para a mesma conta, uma vez; escrita recusada com 401 volta sem o aviso de conferir |
| T-398 | P6 | outra conta (sem aviso), saída, recarga e 30 minutos descartam; o aviso do prazo troca sozinho; com envio sem resposta, manda conferir |
| T-399 | P6 | sessão perdida entre o investimento e o depósito volta só com o depósito |
| T-400 | P6 | `ended` durante uma escrita em cada uma das três telas e na "Investimento salvo": o aviso manda conferir antes |
| T-401 | P6 | saída em outra aba com formulário aberto: descarta e diz o que foi descartado; com envio sem resposta, e também ao sair na própria aba, manda conferir |
| T-402 | P6 | "Sua sessão terminou" só em aba que esteve dentro; não aparece na primeira visita nem depois de recarregar |
| T-403 | P6 | cabeçalho sem quebra de layout em 390, 700, 800 e 1280 px, com a ordem do Tab |
| T-404 | P6 | avisos de "Sessão terminou" e "Saiu" anunciados, com o foco no `<h1>` |
| T-405 | P7 | criar conta, entrar, recarregar, sair (Chromium e Firefox) |
| T-406 | P7 | A cadastra; B não vê nada na Início, em Investimentos, em Depósitos nem no Detalhe por endereço |
| T-407 | P7 | resposta atrasada da conta A não aparece depois de B entrar |
| T-408 | P7 | escrita da conta A em andamento na saída não navega nem confirma na conta B |
| T-409 | P7 | duas abas renovam ao mesmo tempo: as duas continuam dentro |
| T-410 | P7 | sair numa aba tira as outras e esvazia o conteúdo |
| T-411 | P7 | entrar com B numa aba troca a outra, que mostrava A, **e a primeira continua em B**; com a renovação da outra em 429, nada de A fica à vista |
| T-412 | P7 | recarregar no meio da renovação, 6 vezes, mantém a sessão |
| T-413 | P7 | sessão perdida em cada formulário, e a volta com o preenchido |
| T-414 | P7 | rota protegida pedida sem sessão abre depois de entrar, com `?data=` |
| T-415 | P7 | login parado: a sessão continua com o token atual; ao abrir, "Tentar de novo" |
| T-416 | P7 | "Voltar" depois de sair não mostra dado nenhum |
| T-417 | P7 | `axe` e teclado nas duas telas e no painel, com os erros visíveis |
| T-418 | P7 | sem rolagem horizontal de 360 a 1440 px e com a fonte em 200% |
| T-419 | P7 | depois de entrar, os três armazenamentos do navegador estão vazios e `document.cookie` não mostra o cookie |
| T-420 | P7 | entrar e renovar em `localhost` e `127.0.0.1` (Chromium e Firefox) |
| T-421 | P8 | a política exata, com nonce diferente a cada resposta e igual no HTML |
| T-422 | P8 | nenhum marcador `__CSP_NONCE__` sai do Nginx, em nenhuma rota nem em `/index.html` |
| T-423 | P8 | todas as rotas, com e sem dados, sem violação (Chromium e Firefox) |
| T-424 | P8 | um `<script>` e um `<style>` sem nonce são bloqueados |
| T-425 | P8 | nenhum template com `style="` |
| T-426 | P8 | com o JavaScript bloqueado, o formulário de entrada não envia nada |
| T-427 | P9 | limite de login pelo Nginx com `X-Forwarded-For` forjado |
| T-428 | P9 | J-01 a J-03 com uma conta nova contra a imagem |
| T-429 | P9 | `e2e-latest` resolve a imagem de migração do auth pelo rótulo |
| T-430 | P7 | RNF-05 com 50 depósitos, contando a retomada da sessão |
| T-431 | decisão 12 | cadastro que parou no meio: a entrada diz que o investimento foi salvo, nos dois casos do depósito, no prazo vencido e no descarte |
| T-432 | decisão 13 | envio sem resposta: o link do aviso abre a lista certa em outra aba, com `noopener`, e o formulário recuperado continua intacto |

## Critérios

Os do `ROADMAP.md` (W8). Em todas as etapas valem: teste antes do código, lint, Stylelint, tipos, contrato, cobertura e build
sem aviso, e o orçamento do RNF-01. Na verificação visual há uma exceção: ao abrir uma tela sem sessão, o navegador registra no
console o 401 de `/api/auth/refresh`, que o app não tem como evitar, porque não pode ler o cookie.

## Riscos aceitos

- **Prazo do formulário vencido sem aviso** (decisão 15). Com o computador dormindo mais de 30 minutos na tela de entrada, o
  formulário guardado vence e volta em branco sem dizer por quê em três casos: Enter com e-mail e senha já preenchidos, entrada por
  outra aba e clique instantâneo em "Entrar". No clique comum o aviso aparece, mas o botão sobe e esse primeiro clique se perde; o
  segundo funciona. Nada vaza.
- **O cookie não separa portas.** Dois ambientes em `localhost` derrubam a sessão um do outro. Está no README.
- **Resposta da renovação perdida de vez** (rede cai depois da troca): o cookie antigo recebe 409 e, passados 10 s, 401. A
  pessoa entra de novo. É o preço de detectar token roubado, e nenhum desenho no front evita.
- **Página recarregada solta a trava** com a renovação ainda no ar. A nova página recebe 409 e espera, como na tabela. Se a
  pessoa entrar com outra conta nesse instante, uma resposta atrasada pode apagar ou trocar o cookie novo pelo antigo. A sessão
  antiga já foi revogada pelo auth, então ela entra de novo e não vê a conta anterior.
- **Quem usa a mesma máquina divide o limite por IP** (ver as provas).
- **O trace do Playwright guarda senha e token.** Ele é gravado quando um teste falha e publicado no relatório do CI. Só há contas
  geradas para uma stack que deixa de existir no fim do job; nenhum teste usa conta real.
- **Aba congelada pelo navegador:** não confirmamos quando ela recebe os avisos das outras. Ao voltar, a primeira renovação corrige;
  até lá, o conteúdo antigo pode ficar à vista.
- **Token de acesso vale até 15 minutos depois da saída** na API. Ele não sai da memória da aba.
- **Script malicioso dentro da página** pode usar a sessão enquanto a aba está aberta, mesmo sem ler o cookie. A CSP e os
  Trusted Types são a defesa; não há como proteger o token de um script da própria origem.

## Relatório

O de sempre: o que mudou por passo, testes e bundle antes e depois, capturas, veredito de cada revisor e o que ficou aberto.

## Revisão da spec

Em 25/12/2026, por `revisor-arquitetura` (2 bloqueantes), `revisor-ux` (2) e `revisor-seguranca` (1; feita por um agente geral com as
instruções do arquivo novo). As três reprovaram a primeira versão e aprovaram a segunda, sem bloqueante. Os achados da segunda
leitura também foram incorporados, sem uma terceira.

**Bloqueantes da primeira leitura, todos incorporados:**

- A troca de conta numa aba mandava `ended` e derrubava a conta nova na outra. Virou a tabela "Entre abas".
- Uma sessão que acaba com uma escrita no ar pedia para salvar de novo o que talvez já estivesse salvo.
- "Continua guardado nesta aba" ficava falso depois do prazo ou da recarga, e o descarte era silencioso.
- O aceite do P2 era impossível: três specs da imagem esperavam 200 sem token.
- O `test:e2e` quebrava no P4 e só era consertado no P7. O fixture da sessão simulada foi para o P4.

**Importantes:** todos incorporados. **Menores:** todos incorporados, menos os da lista abaixo.

**Não incorporados ou só em parte:**

- **Desligar o trace nos testes de conta** (segurança, M4): registrado como risco aceito. O trace é o que explica uma falha que só
  acontece no CI.
- **Não dizer nada do formulário quando outra aba troca de conta** (UX, segunda leitura): a tela diz o que foi descartado, sem o
  conteúdo. O formulário estava à vista naquela aba, e o contrário seria perdê-lo em silêncio. Quem **entra** com outra conta na
  mesma aba continua sem saber dele.
- **Entrega dos avisos a uma aba congelada** (segurança, a confirmar): sem prova, vai para os riscos aceitos.

## Decisões tomadas sem o Matheus

Dúvidas pequenas resolvidas durante a execução, pela opção mais segura que respeita a spec.

| Nº | Passo | Dúvida | Escolha e motivo |
|---|---|---|---|
| 1 | P1 | O snapshot do login traz `servers: http://127.0.0.1:18083/` | Fica como o serviço o entrega: é reproduzível pela porta documentada e não entra nos tipos |
| 2 | P2 | O T-343, de outra fase, listava os três `location` exatos do proxy | Atualizado para os cinco, e passa a exigir também a recusa de caminho disfarçado, nesta ordem |
| 3 | P2 | A recusa de caminho disfarçado, pela spec, vale "nos `location` de `/api`" | Vale também no `/health`: sem ela, `/api/a%2f..%2f..%2fhealth` ia cru para a API. Um `/health` normal não muda |
| 4 | P2 | O `hosts.spec.ts` da imagem, que a spec não cita, também esperava 200 sem token | Mudou como os outros três: 401 sem token e 200 com conta |
| 5 | P2 | Limites do login no ponta a ponta e a tag de migração do login | Limites altos por variável e `RENDE_AUTH_MIGRATOR_TAG`, no mesmo molde da API |
| 6 | P3 | Quanto espera cada operação de sessão | Renovar e sair desistem 15 s depois do pedido da tela, sem abortar. Entrar e criar conta só desistem da trava; depois de enviados, esperam a resposta, porque a tela diz "Está demorando" |
| 7 | P3 | 429 da renovação sem `Retry-After` | Espera 60 s, a janela do limite do auth |
| 8 | P3 | Endereço sem Web Locks | A sessão fica como "fora", nada é enviado, e a tela de entrada diz por quê |
| 9 | P3 | Escrita com resposta 500 quando a sessão acaba depois | Não conta como "sem resposta": só rede, prazo e proxy fora do ar contam |
| 10 | P4 | A chave do outlet seguiria a geração, que também muda ao entrar | Só muda quando uma sessão acaba numa rota da conta: o efeito é o mesmo, sem construir a página duas vezes |
| 11 | P4 | Tela de espera e região anunciada no bundle inicial | Carregam sob demanda: juntas passariam do teto de 10 KB |
| 12 | P4 | Página pública que volta do histórico com sessão ativa | Também renova a sessão, sem esconder nada: é um cuidado a mais |
| 13 | P4 | Histórico ao sair | Numa tela protegida, `/entrar` substitui a entrada; numa pública, empilha |
| 14 | P5 | O Signal Forms sobrescreve o `name` do campo, e o gerenciador de senhas precisa de `email` e `password` | Os dois campos usam `[value]` e `(input)`, com a validação do Signal Forms |
| 15 | P5 | Quando mostrar erro de campo | Só depois de tentar enviar: ao sair do campo, o erro empurraria o link em que a pessoa clica |
| 16 | P5 | Textos que a tabela não traz | Criar conta com senha vazia: "Digite a sua senha.". Acima do máximo: "A senha pode ter no máximo 128 caracteres.". "Continuar" que falha usa o texto de "Sem resposta ao entrar" |
| 17 | P5 | Resposta de sucesso ilegível, e 403 ao entrar | O sucesso ilegível conta como sem resposta; o 403, como indisponível |
| 18 | P5 | Senha à mostra e o corretor do navegador | `spellcheck="false"` e `autocapitalize="none"`, para o texto não ir a um serviço de ortografia |
| 19 | P6 | Aviso do prazo vencido | Substitui o aviso inteiro, sem "Sua sessão terminou", como diz "o aviso troca sozinho" |
| 20 | P6 | Saída em outra aba quando esta já perdeu a sessão e guarda um formulário | Também descarta o guardado, e a tela de entrada diz |
| 21 | P6 | O que guardar do formulário | Só o digitado ou alterado. Na edição, ele volta por cima dos dados frescos da API |
| 22 | P6 | Endereço de volta quando a tela de origem já não serve | Depósito do investimento salvo, detalhe depois de salvar, lista se foi excluído |
| 23 | P6 | Largura em que o cabeçalho passa a duas linhas | 49em (784 px), medida: marca, abas e "Conta" pedem 758 px. Em 800 px ficam numa linha |
| 24 | P7 | Como perder a sessão no ponta a ponta, se a skill só permite `fulfill` para 409, 429 e 500 | O teste troca o token do pedido por um inválido e apaga o cookie: os 401 são da API e do login de verdade |
| 25 | P7 | A J-03 partia da Início, que agora pede conta | Parte de `/sobre-o-projeto`, sem conta, como a ESPECIFICACAO manda |
| 26 | P7 | Trace do Playwright nos testes de conta | Fica como em "Riscos aceitos": só há contas de teste, numa stack descartada no fim |
| 27 | P8 | O T-424 precisa de um trecho hostil no HTML, e a skill só permite `fulfill` para erros | O teste busca a resposta de verdade do Nginx e só acrescenta o trecho: nada da API é simulado |
| 28 | P8 | `If-None-Match: *` ainda recebe 304 do Nginx | Fica: o HTML sai sem validador, e navegador não manda isso num GET |
| 29 | P8 | A regra nova passou do orçamento de estilo de `rf-monthly-bars` por 38 bytes | Dois seletores do mesmo arquivo foram encurtados, sem subir o orçamento. As capturas não mudaram |
| 30 | P9 | Numa falha, a saída do Playwright imprimia token, cookie e senha de teste | Um reporter próprio os troca por `[omitido]` antes de o `list` e o `html` escreverem. Trace e anexos continuam no risco aceito |
| 31 | P9 | Onde provar o 429 do login (T-427) | Projeto `imagem-limite`, último passo do smoke, também no `--http` do PR: custa poucos segundos |
| 32 | P9 | Tag que anda no `e2e:api` | O script baixa `api` e `auth` de novo antes de subir: a `latest` da máquina podia ser velha e rodaria com a migração nova |
| 33 | P10 | O ensaio mostrou três pontos em que o texto literal do README prenderia a pessoa | Só acréscimos: a mensagem do `up` que falha está em `docker compose logs migrator`; `RENDE_WEB_IMAGE` vale em todo `up` da versão antiga; antes de atualizar de novo, apagar a variável e rodar `git checkout main` |
| 34 | P10 | O `compose.override.yml` da demonstração impede a versão antiga de subir | O README manda tirá-lo da pasta antes de voltar |
| 35 | Revisões | O título da aba traz o nome do investimento e fica no histórico do navegador depois de sair | Mantido por decisão do Matheus (decisão 11) |
| 36 | Revisões | A API e o banco das contas dividem a rede dos bancos | Fica: só importa se alguém já executar código dentro da API. Uma rede própria é melhoria para outra fase |
| 37 | Revisões | Dois textos do formulário interrompido podem melhorar: o aviso na entrada não diz que o investimento foi salvo, e conferir a lista na mesma aba perde o que foi recuperado | O Matheus decidiu os dois em 26/12/2026 (decisões 12 e 13) |
| 38 | Revisões | A Sobre o projeto omite o login | Corrigir já: a tela só descreve o que existe, e nenhuma regra proíbe |
| 39 | Revisões | Além do trace, o `error-context.md` do Playwright leva a mensagem de erro sem corte | Mesmo risco aceito: contas de teste, numa stack descartada no fim. A D-13 passa a citar os dois |
| 40 | Revisões | Saída na própria aba, com o investimento salvo e o depósito não: antes, sem envio pendente, nada era dito | Também mostra o texto de saída da decisão 12: a tabela do Matheus não separa as abas |
| 41 | Revisões | Se o arquivo da tela não vier numa navegação da porta | Recarrega o endereço uma vez, com uma marca sem dado de conta no `history.state`. Falhando de novo, para em "Não deu para abrir agora". Os avisos em memória e o formulário interrompido se perdem nessa recarga, como num F5 |
| 42 | Revisões | Quando some o aviso do formulário recuperado | Quando um envio sai de verdade. Um clique barrado por campo inválido não o tira, porque o alerta de conferir antes ainda vale |
| 43 | Revisões | Como conferir a cópia do banco antes do `DELETE` do README | Ler a cópia inteira com `pg_restore` para `/dev/null`: só listar o índice aceita um arquivo cortado |
| 44 | Revisões | Teste de CLS de Depósitos em 390 px falhava às vezes (defeito anterior à W8) | Corrigido: o rodapé volta 150 ms depois de a página assentar. Com movimento reduzido, some e volta na hora, porque toda transição fica em `motion.allowed`. Em repetições sob carga, a regra antiga falhou 14 vezes em 340 e a nova, nenhuma em 650, nos dois modos. O teste também deixou de depender do relógio: a API simulada só responde depois de o rodapé ter sido visto escondido. |
| 45 | Revisões | Quem chega ao depósito pelo botão Registrar o depósito, na tela Investimento salvo, e perde a sessão ali | Vê o texto comum de Registrar depósito. Os textos da decisão 12 valem só para o cadastro que parou no meio. |
| 46 | Verificação | As cinco rodadas do e2e:api com a latest falharam por prazo, com 6 a 115 MB de memória livre | Os projetos de conta do Playwright ganham prazo próprio: 90 s por teste e 15 s por asserção. Cada teste entra de verdade e abre várias abas, e nenhum mede tempo. O CI remoto seria frágil do mesmo jeito. |
| 47 | QA | Roteiro do QA, no lugar da aprovação do Matheus | Passou pelo revisor-seguranca (1 bloqueante: o R42 mandava copiar comandos do README que cairiam no projeto rende) e pelo revisor-ux (0 bloqueantes). Os achados foram incorporados antes de executar; ficaram 40 cenários. |
| 48 | QA | O rascunho do depósito voltava depois de Sair, na mesma conta (QA-W8-02) | O rascunho no history.state passa a valer só na sessão que o criou (UI-16). Consequência: F5 em /depositos/novo também o perde, como nos outros formulários. |
| 49 | QA | Prazo do formulário vencido com a aba parada, sem a tela dizer (QA-W8-04) | O prazo passa a ser conferido também quando a pessoa mexe na tela de entrada. Assim valem os textos já aprovados, e não nasce aviso novo dentro do app. |
| 50 | QA | O aviso Você já entrou em outra aba ficava depois de a outra aba sair (QA-W8-01) | Sai quando a mesma conta sai ou perde a sessão; o digitado fica. A tabela Entre abas ganha esse caso. |
| 51 | QA | Área principal vazia com a rede lenta (QA-W8-05, baixo) | Corrigido enquanto a tela de entrada não chega. O primeiro instante, até o pedaço da própria espera chegar, fica aceito: no bundle inicial passaria do teto de 10 KB. |
| 52 | QA | Revisão de segurança das correções do QA | Aprovada, 0 bloqueantes, 0 importantes, 3 menores. Corrigidos: a limpeza do leitor de tela na primeira entrada da aba, o comentário de um teste e o foco que caía no corpo da página quando o botão Continuar sumia. Aceito: três casos raros em que o prazo vence sem aviso, no ROADMAP. |
| 53 | Verificação | O clique que se perde quando o aviso de prazo vencido troca (O1) e os dois critérios que dependem do Matheus | Registrei o O1 no ROADMAP sem mudar o código: é baixo, o segundo clique funciona, e a autorização cobre bugs altos e médios. Deixei abertos o critério do gerenciador de senhas, sem prova real, e o do formulário interrompido, porque o verificador o condicionou ao aceite do Matheus. O Matheus decidiu os dois em 26/12/2026 (decisões 14 e 15) |

## Andamento

Para retomar: leia esta seção, rode `git status` e siga do primeiro passo aberto. Nada é commitado durante a fase.

| Passo | Situação | Testes | O que falta |
|---|---|---|---|
| Etapa 0 — Pré-condições | concluída | 1267 Vitest, 90 de scripts, `test:e2e` 399, `e2e:api` 166, smoke 95 (79 + 13 + 3), bundle 103.579 B | — |
| P1 — Contratos | concluído | 1267 Vitest, 101 de scripts, bundle 103.579 B | — |
| P2 — Nginx e Composes | concluído | 1267 Vitest, 145 de scripts, `test:e2e` 399 (um estouro de tempo no Firefox, verde 66 de 66 ao repetir), smoke `--http` 142 (139 + 3), bundle 103.579 B | `e2e:api` e as jornadas do smoke ficam vermelhos até o P7, como previsto |
| P3 — Sessão | concluído | 1414 Vitest, 145 de scripts, `core/session` com 98% de cobertura, `test:e2e` verde (3 quedas do Firefox por erro gráfico, projeto repetido 46 de 46), bundle 106.342 B | — |
| P4 — Rotas, porta e limpeza | concluído | 1540 Vitest, 148 de scripts, `test:e2e` 395 de 399 (4 quedas gráficas do Firefox, projeto repetido 46 de 46), smoke `--http` 142 (139 + 3), Lighthouse 100, bundle 112.037 B | Os testes foram escritos antes, mas não rodados em vermelho; 6 mutações dirigidas provaram que eles pegam a falha. `e2e:api` vermelho até o P7 |
| P5 — Telas de conta | concluído | 1621 Vitest, 148 de scripts, `test:e2e` 401 de 401 (na primeira rodada, uma queda gráfica do Firefox), smoke `--http` 142 (139 + 3), Lighthouse 100 nas duas telas, bundle 112.150 B | Capturas conferidas nos estados da tabela, em 1280 e 390 px. Três acabamentos visuais passam para o P6: aviso na coluna estreita, indicador do botão largo e um comentário |
| P6 — Conta, Sair e formulário interrompido | concluído | 1713 Vitest, 148 de scripts, `test:e2e` 423 de 423, smoke `--http` 142 (139 + 3), Lighthouse 100 com o painel aberto e fechado e em `/entrar` com aviso, bundle 112.552 B | Capturas conferidas em 1280, 700 e 390 px. Os três acabamentos do P5 estão feitos. O descarte por recarga (T-398) ganha teste no P7 |
| P7 — Ponta a ponta com duas contas | concluído | `e2e:api` 197 de 197 numa rodada só (eram 166), testes novos repetidos 5 vezes (145 de 145 e 5 de 5), RNF-05 com mediana de 524 ms, 1713 Vitest, 148 de scripts, `test:e2e` 422 de 423 (uma queda do Firefox, projeto repetido 46 de 46), bundle 112.552 B | O smoke com as jornadas roda no P9 |
| P8 — CSP completa | concluído | 1714 Vitest, 158 de scripts, `test:e2e` 423 de 423 (na primeira rodada, uma corrida de um teste do P6, corrigida), `e2e:api` 213 de 213 com o fixture de violação, testes novos repetidos 5 vezes (105 de 105), smoke `--http` 147 (144 + 3), Lighthouse 100, bundle 112.547 B | Dez capturas comparadas com as do P6, sem diferença. O T-422 não foi visto em vermelho, porque antes não havia marcador. O smoke com as jornadas roda no P9 |
| P9 — Smoke, `e2e-latest` e workflows | concluído | 1714 Vitest, 208 de scripts, `test:e2e` 423 de 423, `e2e:api` com as duas `latest` 213 de 213 na terceira rodada, smoke completo 162 (144 + 14 + 3 + 1), smoke `--http` 148 (144 + 3 + 1), `actionlint` e `zizmor` limpos, bundle 112.547 B | As duas primeiras rodadas do `e2e:api` falharam: um 502 porque o script não esperava o login (corrigido, com teste) e uma tela que passou de 5 s em `tabela-fonte-grande` (causa não provada; pouca memória livre; não mudei nada). Os workflows só se confirmam no GitHub |
| P10 — README e documentos | concluído | 1714 Vitest, 208 de scripts, smoke `--http` 148, bundle 112.551 B, `format`, `lint` e `typecheck` limpos. Procedimento de atualização ensaiado do zero no Git Bash e no PowerShell, em projetos próprios: a falha do `up`, a volta, a cópia, a restauração e a atualização. A conta de demonstração apagada responde 401 e não volta | No ensaio, `git pull` e `git checkout` foram simulados trocando os arquivos da cópia, e o `pull` da imagem nova do front só existe depois da release |
| Revisões, verificação, QA e fechamento | concluídas: terceira verificação APROVADA, com a ressalva do gerenciador de senhas resolvida pela decisão 14; QA sem bugs bloqueantes, cinco bugs corrigidos e conferidos à mão; os 15 critérios marcados no ROADMAP | 1816 Vitest, 208 de scripts, `test:e2e` 435, `e2e:api` 221, smoke 162, smoke `--http` 148, bundle 113.041 B | nada segura a fase. Sem prova: itens M2, M3 e M5. Pendência de baixa prioridade: preenchimento automático depois de sair, sem recarregar |

**Retrato dos recursos do Matheus antes da fase** (25/12/2026), a conferir no fim. Id curto do contêiner e início:

| Contêiner | Id | Início |
|---|---|---|
| `rende-api-1` | `d63b8f62892a` | 25/12 10:16:19Z |
| `rende-web-1` | `e37a26e4de42` | 25/12 10:16:05Z |
| `rende-migrator-1` (saiu com 0) | `4b0f96c9adbc` | 25/12 10:16:09Z |
| `rende-db-1` | `e44ce739ca22` | 25/12 10:16:02Z |
| `fixedincome-api` | `46646979e101` | 25/12 10:16:16Z |
| `fixedincome-db` | `829f279ad523` | 25/12 10:16:03Z |

Volumes: `renda-fixa-api_fixedincome-db-data` (criado em 19/08/2026), `rende_db-data` (22/12/2026), `freellmapi_freellmapi-data` e
sete anônimos. Se o computador reiniciar, o início muda; o id e o volume não podem mudar. `../renda-fixa-api` estava em `6236c39` e
`../renda-fixa-auth` em `c13c565`, os dois limpos.
