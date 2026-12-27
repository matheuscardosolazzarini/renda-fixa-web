import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, UrlSerializer, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';
import { apiEnvelopeInterceptor } from './core/http/api-envelope.interceptor';
import { networkRetryInterceptor } from './core/http/network-retry.interceptor';
import { onViewTransitionCreated } from './core/layout/view-transitions';
import { provideHiddenAmounts } from './core/preferences/provide-hidden-amounts';
import { TolerantUrlSerializer } from './core/routing/tolerant-url-serializer';
import { provideDialogDismissal } from './core/session/dialog-dismissal';
import { sessionInterceptor } from './core/session/session.interceptor';

registerLocaleData(localePt, 'pt-BR');

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withViewTransitions({ onViewTransitionCreated })),
    // Um `%` malformado na URL mantém a rota em vez de levar à Apresentação com aviso no console (QA-W5-B03).
    { provide: UrlSerializer, useClass: TolerantUrlSerializer },
    // A ordem importa: a sessão vê o 401 cru, e cada repetição dela passa de novo pela rede (D-18).
    provideHttpClient(withInterceptors([apiEnvelopeInterceptor, sessionInterceptor, networkRetryInterceptor])),
    provideDialogDismissal(),
    provideHiddenAmounts(),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
  ],
};
