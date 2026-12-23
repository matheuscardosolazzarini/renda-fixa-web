import { ApiError } from './api-error';

/**
 * Os campos da tela que o erro aponta, na ordem de `screenFields` (a ordem da tela). Só no 400. Se `fields` vier vazio ou
 * trouxer um campo que a tela não mostra, devolve vazio: a mensagem é uma só para todos os campos, e vai inteira para o
 * aviso do topo.
 */
export function formFieldsForError<Field extends string>(error: ApiError, screenFields: readonly Field[]): Field[] {
  const shown: readonly string[] = screenFields;
  if (error.status !== 400 || !error.fields.every((field) => shown.includes(field))) return [];
  return screenFields.filter((field) => error.fields.includes(field));
}
