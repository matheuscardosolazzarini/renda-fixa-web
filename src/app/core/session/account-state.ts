/**
 * O que vai no `history.state` leva o id da conta: o "Voltar" depois de trocar de conta não mostra nada da anterior.
 * Sem id de um lado só, não é da conta.
 */
export function belongsToAccount(state: Record<string, unknown>, accountId: string | null): boolean {
  return (typeof state['accountId'] === 'string' ? state['accountId'] : null) === accountId;
}

/**
 * O que só vale na sessão que o criou: a mesma conta e a mesma marca desta aba (`Session.sessionMark`). Depois de sair
 * ou de recarregar, não volta nem para a mesma conta.
 */
export function belongsToSession(
  state: Record<string, unknown>,
  accountId: string | null,
  sessionMark: string | null,
): boolean {
  const mark = typeof state['sessionMark'] === 'string' ? state['sessionMark'] : null;
  return belongsToAccount(state, accountId) && mark === sessionMark;
}
