import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';
import { apiEnvelopeInterceptor } from './core/http/api-envelope.interceptor';
import { skipTransitionWhenReducedMotion } from './core/layout/view-transitions';

registerLocaleData(localePt, 'pt-BR');

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withViewTransitions({ onViewTransitionCreated: skipTransitionWhenReducedMotion })),
    provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
  ],
};
