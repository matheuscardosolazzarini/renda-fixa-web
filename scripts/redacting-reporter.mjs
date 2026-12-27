// Tira senha, token e cookie do que o Playwright escreve (W8, P9). Um pedido de `request` que falha imprime no `Call log`
// os cabeçalhos dele, com o `Authorization` e o cookie de renovação, e uma comparação imprime o valor que veio. As contas
// são de teste, numa stack descartada no fim, mas o log do CI é público. É o primeiro reporter do `playwright.config.ts`: o
// `list` e o `html` leem depois os mesmos objetos, já limpos. O trace fica como está (risco aceito na spec). Só módulos
// nativos do Node.

const MARK = '[omitido]';

/** A ordem importa só na legibilidade: cada regra vale sozinha. O `\u001b` é o começo de uma cor no terminal. */
const RULES = [
  // Os cabeçalhos do `Call log`: `- cookie: …`.
  [/(-[ \t]+(?:authorization|set-cookie|cookie):[ \t]*)[^\r\n\u001b]+/gi, `$1${MARK}`],
  [/\bBearer[ \t]+[\w.~+/=-]{12,}/g, `Bearer ${MARK}`],
  [/\beyJ[\w-]{10,}(?:\.[\w-]*){0,2}/g, MARK],
  [/(__Secure-rende-refresh=)[^;,\s"'\\\u001b]+/g, `$1${MARK}`],
  // O valor de um cookie numa comparação, como o que o `context.cookies()` devolve.
  [/(\bvalue["']?:[ \t]*(?:\u001b\[\d+m)*["'](?:\u001b\[\d+m)*)[\w-]{40,}/g, `$1${MARK}`],
  [/("(?:password|accessToken)"[ \t]*:[ \t]*")(?:\\.|[^"\\\r\n])*/g, `$1${MARK}`],
  // As senhas dos testes (`e2e/support/session.ts` e `conta-de-teste.ts`).
  [/\brende-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, MARK],
  [/\brende-e2e-senha[\w-]*/g, MARK],
];

export function redact(text) {
  return RULES.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), text);
}

/** Troca no próprio objeto os textos de um erro, e os da causa dele. */
function clean(error) {
  if (!error) {
    return;
  }
  for (const [key, value] of Object.entries(error)) {
    if (typeof value === 'string') {
      error[key] = redact(value);
    } else if (key === 'cause') {
      clean(value);
    }
  }
}

export default class RedactingReporter {
  /** O título de um passo de digitação leva o texto digitado. */
  onStepEnd(_test, _result, step) {
    step.title = redact(step.title);
    clean(step.error);
  }

  onTestEnd(_test, result) {
    clean(result.error);
    for (const error of result.errors) {
      clean(error);
    }
  }

  onError(error) {
    clean(error);
  }

  printsToStdio() {
    return false;
  }
}
