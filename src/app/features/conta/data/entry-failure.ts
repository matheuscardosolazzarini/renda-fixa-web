import type { ApiError } from '../../../core/http/api-error';
import { formFieldsForError } from '../../../core/http/form-fields';

export type EntryMode = 'sign-in' | 'sign-up';
export type EntryField = 'email' | 'password';

/** O que a tela mostra quando entrar ou criar conta não deu certo. */
export interface EntryFailure {
  fields: Partial<Record<EntryField, string>>;
  /** O aviso do alto, quando o erro não é de um campo. */
  notice: string | null;
  /** O aviso traz o link "Entrar": a conta pode ter sido criada. */
  offerSignIn: boolean;
  /** Já existe conta com o e-mail digitado. */
  emailTaken: boolean;
}

/** Os campos das duas telas, na ordem em que aparecem. */
export const ENTRY_FIELDS: readonly EntryField[] = ['email', 'password'];

export const SIGN_IN_UNAVAILABLE_MESSAGE = 'Não conseguimos entrar agora. Espere um pouco e tente de novo.';
const SIGN_UP_NOT_SENT_MESSAGE = 'Não conseguimos criar a sua conta agora. Nada foi enviado: tente de novo.';
const SIGN_UP_NO_RESPONSE_MESSAGE =
  'Não tivemos resposta. A conta pode ter sido criada: tente entrar com este e-mail e esta senha antes de criar de novo.';
// O cadastro recusado também conta no limite, e a mensagem do serviço não diz que a conta não foi criada.
const SIGN_UP_RATE_LIMIT_MESSAGE =
  'Muitas tentativas em pouco tempo. Sua conta não foi criada. Espere um minuto e tente de novo.';

function failure(changes: Partial<EntryFailure>): EntryFailure {
  return { fields: {}, notice: null, offerSignIn: false, emailTaken: false, ...changes };
}

/**
 * A tabela de estados das duas telas (W8). `not-sent`: a vez não chegou, e nada foi enviado. A mensagem do serviço só
 * aparece quando fala do que a pessoa fez: num 5xx, numa queda ou numa resposta ilegível, o texto é da tela.
 */
export function entryFailure(mode: EntryMode, error: ApiError | 'not-sent'): EntryFailure {
  const signUp = mode === 'sign-up';
  if (error === 'not-sent') {
    return failure({ notice: signUp ? SIGN_UP_NOT_SENT_MESSAGE : SIGN_IN_UNAVAILABLE_MESSAGE });
  }
  const { status, message } = error;
  // Abaixo de 300 (inclusive o 0): a resposta não chegou, ou um sucesso veio ilegível.
  if (error.connection || status < 300 || status >= 500) {
    return signUp
      ? failure({ notice: SIGN_UP_NO_RESPONSE_MESSAGE, offerSignIn: true })
      : failure({ notice: SIGN_IN_UNAVAILABLE_MESSAGE });
  }
  const named = formFieldsForError(error, ENTRY_FIELDS);
  if (named.length > 0) {
    return failure({ fields: Object.fromEntries(named.map((field) => [field, message])) });
  }
  if (signUp && status === 409) {
    return failure({ fields: { email: message }, emailTaken: true });
  }
  if (signUp && status === 429) {
    return failure({ notice: SIGN_UP_RATE_LIMIT_MESSAGE });
  }
  // Na entrada, o 403 é o de "outro site", que não diz nada a quem está no app.
  if (!signUp && status === 403) {
    return failure({ notice: SIGN_IN_UNAVAILABLE_MESSAGE });
  }
  return failure({ notice: message });
}
