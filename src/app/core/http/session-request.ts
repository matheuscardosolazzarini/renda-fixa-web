import { HttpContext, HttpContextToken } from '@angular/common/http';

/**
 * Marca os pedidos de `/api/auth/` (D-18): eles ficam fora da sessão, que os faz, e da repetição de rede, que abortaria
 * em 15 s um pedido que troca o cookie.
 */
export const SESSION_REQUEST = new HttpContextToken<boolean>(() => false);

export function sessionRequestContext(): HttpContext {
  return new HttpContext().set(SESSION_REQUEST, true);
}
