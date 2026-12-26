import { ApiError, GENERIC_ERROR_MESSAGE } from './api-error';

export type WriteOperation =
  'create-investment' | 'edit-investment' | 'delete-investment' | 'create-deposit' | 'partial-deposit';

const DEPOSIT_NO_RESPONSE_MESSAGE =
  'Não tivemos resposta ao registrar o depósito. Confira em Depósitos se ele já aparece antes de tentar de novo.';

const NO_RESPONSE_MESSAGES: Record<WriteOperation, string> = {
  'create-investment':
    'Não tivemos resposta ao salvar o investimento. Confira em Meus investimentos se ele já aparece antes de tentar de novo.',
  'edit-investment': 'Não tivemos resposta ao salvar as alterações. Confira o investimento antes de tentar de novo.',
  'delete-investment': 'Não tivemos resposta ao excluir. Confira em Meus investimentos se ele ainda aparece.',
  'create-deposit': DEPOSIT_NO_RESPONSE_MESSAGE,
  'partial-deposit': DEPOSIT_NO_RESPONSE_MESSAGE,
};

const NOTHING_SAVED_MESSAGE =
  'Não conseguimos confirmar o seu acesso agora. Nada foi salvo: espere um pouco e tente de novo.';

const ACCESS_MESSAGES: Record<WriteOperation, string> = {
  'create-investment': NOTHING_SAVED_MESSAGE,
  'edit-investment': NOTHING_SAVED_MESSAGE,
  'delete-investment':
    'Não conseguimos confirmar o seu acesso agora. O investimento não foi excluído: espere um pouco e tente de novo.',
  'create-deposit': NOTHING_SAVED_MESSAGE,
  // Como causa da falha parcial, em que o investimento já foi salvo.
  'partial-deposit': 'Não conseguimos confirmar o seu acesso agora. Espere um pouco.',
};

const FORM_CONFLICT_MESSAGE =
  'Outra alteração neste investimento chegou ao mesmo tempo. O que você digitou continua aqui: tente de novo.';
const DELETE_CONFLICT_MESSAGE =
  'Outra alteração neste investimento chegou ao mesmo tempo. Ele não foi excluído: tente de novo.';
const FORM_RATE_LIMIT_MESSAGE =
  'Muitas alterações em pouco tempo. Aguarde alguns instantes e tente de novo. O que você digitou continua aqui.';
const DELETE_RATE_LIMIT_MESSAGE = 'Muitas alterações em pouco tempo. Aguarde alguns instantes e tente excluir de novo.';
const PARTIAL_CONFLICT_MESSAGE = 'Outra alteração neste investimento chegou ao mesmo tempo.';
const PARTIAL_RATE_LIMIT_MESSAGE = 'Muitas alterações em pouco tempo. Aguarde alguns instantes.';
const NOT_FOUND_MESSAGE = 'Este investimento não existe mais. Ele pode ter sido excluído em outra aba.';

/** Retorna o texto apropriado para uma falha de escrita, sem decidir onde a interface deve exibi-lo. */
export function writeErrorMessage(error: ApiError, operation: WriteOperation): string {
  if (error.connection) {
    return NO_RESPONSE_MESSAGES[operation];
  }

  if (error.access) {
    return ACCESS_MESSAGES[operation];
  }

  switch (error.status) {
    case 400:
    case 503:
      return error.message;
    case 404:
      return NOT_FOUND_MESSAGE;
    case 409:
      if (operation === 'partial-deposit') return PARTIAL_CONFLICT_MESSAGE;
      return operation === 'delete-investment' ? DELETE_CONFLICT_MESSAGE : FORM_CONFLICT_MESSAGE;
    case 429:
      if (operation === 'partial-deposit') return PARTIAL_RATE_LIMIT_MESSAGE;
      return operation === 'delete-investment' ? DELETE_RATE_LIMIT_MESSAGE : FORM_RATE_LIMIT_MESSAGE;
    default:
      return GENERIC_ERROR_MESSAGE;
  }
}
