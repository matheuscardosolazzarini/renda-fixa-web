// O que o smoke roda e que precisa de um nome para ser testado (W8, P9). Só módulos nativos do Node.

/**
 * As três jornadas contra a imagem (T-428). `jornadas` filtra o `chromium-api`; as dependências dele (`api-pronta`,
 * `api-vazia`, `j01`, `api-dados`) rodam inteiras, porque o filtro de arquivo não vale para elas. A J-01 é a do projeto
 * `j01` e cria a própria conta; a J-02 e a J-03 são as do `chromium-api`.
 */
export const JOURNEY_ARGS = ['--project=chromium-api', 'jornadas'];

/** Os limites do login que o smoke sobe. Sem eles no ambiente, o `docker-compose.yml` passa os padrões do serviço. */
export const LIMIT_VARIABLES = [
  'RENDE_LOGINS_PER_MINUTE',
  'RENDE_REGISTRATIONS_PER_MINUTE',
  'RENDE_AUTH_REQUESTS_PER_MINUTE',
];

/** Uma cópia do ambiente para recriar o login com os limites padrão (T-427). */
export function withDefaultLimits(env) {
  return Object.fromEntries(Object.entries(env).filter(([name]) => !LIMIT_VARIABLES.includes(name)));
}
