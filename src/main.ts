import {bootstrapApplication} from '@angular/platform-browser';
import {provideHttpClient, withInterceptors} from '@angular/common/http';
import {provideOAuthClient, OAuthStorage} from 'angular-oauth2-oidc';
import {PortalSessionStorage} from './app/session-storage';
import {portalTransport} from './app/portal-transport';
import {AppComponent} from './app/app.component';

bootstrapApplication(AppComponent, {providers: [provideHttpClient(withInterceptors([portalTransport])), provideOAuthClient(), {provide: OAuthStorage, useFactory: () => new PortalSessionStorage()}]})
  .catch(() => { /* Keep errors sanitized; never log OIDC configuration/tokens. */ });
