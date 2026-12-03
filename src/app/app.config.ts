import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';
import { apiEnvelopeInterceptor } from './core/http/api-envelope.interceptor';
import { networkRetryInterceptor } from './core/http/network-retry.interceptor';
import { onViewTransitionCreated } from './core/layout/view-transitions';

registerLocaleData(localePt, 'pt-BR');

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withViewTransitions({ onViewTransitionCreated })),
    provideHttpClient(withInterceptors([apiEnvelopeInterceptor, networkRetryInterceptor])),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
  ],
};
