import { ApiError } from './api-error';

/** O que a tela de CDI e inflação estava lendo quando falhou: um indicador ou os dois (aviso único). */
export type ReadOperation = 'cdi' | 'inflation' | 'indexes';

// Sem "seus dados" nem "confira sua conexão": a tela não mostra dado da pessoa, e quem pode estar fora é a API.
const NO_RESPONSE_MESSAGES: Record<ReadOperation, string> = {
  cdi: 'Não conseguimos carregar o CDI agora. Tente de novo em alguns instantes.',
  inflation: 'Não conseguimos carregar a inflação agora. Tente de novo em alguns instantes.',
  indexes: 'Não conseguimos carregar o CDI e a inflação agora. Tente de novo em alguns instantes.',
};

/**
 * Retorna o texto de uma falha de leitura da tela de CDI e inflação, sem decidir onde a interface o exibe. Sem resposta
 * ganha o texto do indicador; qualquer outro erro mantém a mensagem que o core já preparou (a da API no 400, a genérica
 * no 500).
 */
export function readErrorMessage(error: ApiError, operation: ReadOperation): string {
  return error.connection ? NO_RESPONSE_MESSAGES[operation] : error.message;
}
