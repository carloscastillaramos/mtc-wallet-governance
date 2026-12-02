import {TestBed} from '@angular/core/testing';
import {HttpClientTestingModule, HttpTestingController} from '@angular/common/http/testing';
import {OAuthService} from 'angular-oauth2-oidc';
import {PortalApi} from './portal-api';

describe('PortalApi - contrato institucional HTTP', () => {
  let api: PortalApi;
  let http: HttpTestingController;
  let oauth: jasmine.SpyObj<OAuthService>;
  const base = 'https://provider.mtc.example/api/v1/mtc/portal';

  beforeEach(() => {
    oauth = jasmine.createSpyObj<OAuthService>('OAuthService', [
      'hasValidAccessToken', 'getAccessToken', 'initCodeFlow', 'logOut',
      'setStorage', 'configure', 'loadDiscoveryDocument', 'tryLoginCodeFlow'
    ]);
    oauth.hasValidAccessToken.and.returnValue(true);
    oauth.getAccessToken.and.returnValue('jwt-local-test-only');
    oauth.loadDiscoveryDocument.and.resolveTo({info: {discoveryDocument: {
      issuer: 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_Test',
      authorization_endpoint: 'https://auth.mtc.example/oauth2/authorize',
      token_endpoint: 'https://auth.mtc.example/oauth2/token',
      jwks_uri: 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_Test/.well-known/jwks.json',
      userinfo_endpoint: 'https://auth.mtc.example/oauth2/userInfo',
      end_session_endpoint: 'https://auth.mtc.example/logout'
    }}} as any);
    oauth.tryLoginCodeFlow.and.resolveTo(undefined as any);
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [PortalApi, {provide: OAuthService, useValue: oauth}]
    });
    api = TestBed.inject(PortalApi);
    http = TestBed.inject(HttpTestingController);
    api.config = {
      apiBase: 'https://provider.mtc.example', authOrigin: 'https://auth.mtc.example', clientId: 'mtc-portal-test',
      issuer: 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_Test'
    };
  });
  afterEach(() => http.verify());

  it('valida configuración institucional antes de activar OIDC', async () => {
    const start = api.initialize();
    const req = http.expectOne('/mtc-runtime-config.json');
    req.flush({issuer: 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_Test',
      clientId: 'mtc-portal-test', apiBase: 'https://provider.mtc.example', authOrigin: 'https://auth.mtc.example'});
    await start;
    expect(oauth.setStorage).toHaveBeenCalled();
    expect(oauth.tryLoginCodeFlow).toHaveBeenCalled();
    expect(oauth.configure).toHaveBeenCalledWith(jasmine.objectContaining({
      responseType: 'code', requireHttps: true, strictDiscoveryDocumentValidation: false,
      scope: 'openid profile mtc-wallet-provider/wallet.portal'
    }));
  });

  it('rechaza configuraciones que no son Cognito institucional HTTPS', async () => {
    const start = api.initialize();
    const req = http.expectOne('/mtc-runtime-config.json');
    req.flush({issuer: 'https://example.org/openid', clientId: 'mtc-portal-test',
      apiBase: 'http://provider.inseguro', authOrigin: 'https://auth.mtc.example'});
    await expectAsync(start).toBeRejectedWithError('La configuración institucional OIDC aún no está disponible');
    expect(oauth.configure).not.toHaveBeenCalled();
  });

  it('rechaza un token endpoint no autorizado antes del code flow', async () => {
    oauth.loadDiscoveryDocument.and.resolveTo({info: {discoveryDocument: {
      issuer: 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_Test',
      authorization_endpoint: 'https://auth.mtc.example/oauth2/authorize',
      token_endpoint: 'https://externo.example/oauth2/token',
      jwks_uri: 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_Test/.well-known/jwks.json'
    }}} as any);
    const start = api.initialize();
    http.expectOne('/mtc-runtime-config.json').flush({
      issuer: 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_Test',
      clientId: 'mtc-portal-test', apiBase: 'https://provider.mtc.example',
      authOrigin: 'https://auth.mtc.example'
    });
    await expectAsync(start).toBeRejectedWithError('El documento OIDC no corresponde al dominio institucional autorizado');
    expect(oauth.tryLoginCodeFlow).not.toHaveBeenCalled();
    expect(api.config).toBeNull();
  });

  it('registra alta sin llamar un endpoint de persistencia directa', async () => {
    const pending = api.registerGrant('MTC-01', {
      dni: '00000000', institutionalCode: 'LAB', unit: 'Operaciones', validUntil: '2026-12-31'
    });
    const req = http.expectOne(base + '/entities/MTC-01/requests/grants');
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-local-test-only');
    expect(req.request.headers.get('Idempotency-Key')).toMatch(/^[0-9a-f]{32}$/);
    expect(req.request.body.institutionalCode).toBe('LAB');
    req.flush({id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'}, {status: 201, statusText: 'Created'});
    expect((await pending).id).toBe('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  });

  it('aprueba usando la ruta de decisión y sin reenviar datos del verificador', async () => {
    const pending = api.approveRequest('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    const req = http.expectOne(base + '/requests/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/approve');
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-local-test-only');
    expect(req.request.body).toEqual({});
    req.flush(null, {status: 204, statusText: 'No Content'});
    await pending;
  });

  it('requiere fundamento para el rechazo y usa el endpoint de decisión', async () => {
    const pending = api.rejectRequest('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'No procede');
    const req = http.expectOne(base + '/requests/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/reject');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({reason: 'No procede'});
    req.flush(null, {status: 204, statusText: 'No Content'});
    await pending;
  });

  it('sube un Excel como solicitud y nunca envía la aprobación implícita', async () => {
    const file = new File(['xlsx-demo'], 'padron.xlsx', {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    const pending = api.upload('MTC-01', file);
    const req = http.expectOne(base + '/entities/MTC-01/imports');
    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBeTrue();
    // FormData may create a distinct File wrapper while preserving its payload.
    const uploaded = (req.request.body as FormData).get('file') as File;
    expect(uploaded instanceof File).toBeTrue();
    expect(uploaded.name).toBe(file.name);
    expect(uploaded.type).toBe(file.type);
    expect(uploaded.size).toBe(file.size);
    expect(await uploaded.text()).toBe('xlsx-demo');
    expect(req.request.headers.has('Content-Type')).toBeFalse();
    expect(req.request.headers.has('Idempotency-Key')).toBeTrue();
    req.flush({id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', status: 'VALIDATED', rows: 1,
      created: 0, duplicates: 0}, {status: 201, statusText: 'Created'});
    expect((await pending).status).toBe('VALIDATED');
  });

  it('no construye solicitudes sin access token válido', async () => {
    oauth.hasValidAccessToken.and.returnValue(false);
    expect(() => api.me()).toThrowError('Sesión institucional no disponible');
    http.expectNone(base + '/me');
  });
  it('descarta respuesta de una sesión cerrada', async () => {
    const pending = api.me();
    const req = http.expectOne(base + '/me');
    api.logout();
    req.flush({id:'old',roles:['SUPER_ADMIN']});
    await expectAsync(pending).toBeRejectedWithError('Sesión finalizada');
  });
  it('prohíbe importar tokens LAB en producción', async () => {
    await expectAsync(api.loginLab('registrador','test')).toBeRejectedWithError('LAB no disponible');
    http.expectNone('/api/v1/mtc/portal/me');
  });
});
