import {Proposal,Policy} from './governance-request-model';
import {GovernanceProfile, GovernanceView, GovernanceDraft, GovernanceSave} from './governance-model';
import {Injectable, inject} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {firstValueFrom, Observable, timeout, map, catchError, throwError} from 'rxjs';
import {HttpErrorResponse} from '@angular/common/http';
import {LAB_MODE} from './lab-mode';
import * as labAuth from './lab-auth';
import {PortalSessionStorage, labExpiry} from './session-storage';
import {OAuthService} from 'angular-oauth2-oidc';

export interface CredentialEventAudit {eventReference:string;entityCode:string;credentialType:string;recordVersion:number;previousStatus:string;newStatus:string;currentStatus:string;outcome:string;receivedAt:string;processedAt:string|null;queuedNotifications:number;sentNotifications:number;failedNotifications:number;notificationAttempts:number;reconciliationFailures:number;lastReconciledAt:string|null;}
export interface CredentialEventAuditPage {items:CredentialEventAudit[];hasMore:boolean;}
export interface RuntimeConfig {issuer: string; clientId: string; apiBase: string; authOrigin: string;}
export interface Entity {id: string; code: string; name: string;}
export interface Grant {id: string; institutionalCode: string; unit: string | null; status: string;
  validFrom: string; validUntil: string; version: number;}
export type Role = 'SUPER_ADMIN' | 'MESA_PARTES_REGISTRADOR' | 'MESA_PARTES_APROBADOR' | 'GOVERNANCE_ADMIN';
export interface Operator {id: string; issuer: string; subject: string; roles: Role[];}
export interface DeviceRecord {id: string; kind: 'ANDROID_LAB' | 'LAB_FIXTURE' | 'INSTITUTIONAL';
  platform: string; application: string; status: string; assurance: string; accreditation: string;
  maskedDocument?: string | null; activeVerifierLinks: number; consumedLabAuthorizations: number | null; createdAt: string; updatedAt: string;}
export interface DevicePage {items: DeviceRecord[]; hasMore: boolean;}
export interface LabIssuanceEvent {runId: string; format: 'SD-JWT' | 'mDOC'; createdAt: string;
  authorizedAt: string | null; consumedAt: string | null;}
export interface LabIssuanceHistory {items: LabIssuanceEvent[]; hasMore: boolean;}
export interface OperatorRecord {id: string; subject: string; status: string; roles: Role[];}
export interface ImportResult {id: string; status: string; rows: number; created: number; duplicates: number;}
export interface WorkRequest {id: string; entityCode: string | null; action: string; resourceId: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED'; requestedBy: string; requestedAt: string;
  decidedBy: string | null; decidedAt: string | null; decisionReason: string | null;
  appliedResourceId: string | null;}

@Injectable({providedIn: 'root'})
export class PortalApi {
  private readonly http = inject(HttpClient);
  private readonly oauth = inject(OAuthService);
  config: RuntimeConfig | null = null;
  readonly lab = LAB_MODE && location.origin === 'https://localhost:4200';
  private readonly storage = new PortalSessionStorage();
  private labToken = '';
  private refreshHandle = '';
  private renewing = false;
  preferredEntity = '';
  get secondsRemaining(): number {return Math.max(0, Math.ceil((this.expiry-Date.now())/1000));}
  private expiry = 0;
  private generation = 0;

  private request<T>(source: Observable<T>): Promise<T> {
    const generation = this.generation;
    return firstValueFrom(source.pipe(timeout(15000), map(value => {
      if (generation !== this.generation || !this.loggedIn()) throw new Error('Sesión finalizada');
      return value;
    }), catchError(error => {
      if (generation === this.generation && error instanceof HttpErrorResponse && error.status === 401) this.logout();
      return throwError(() => error);
    })));
  }

  private acceptGrant(grant: labAuth.LabGrant): void {
    if (grant.token_type !== 'Bearer' || grant.expires_in !== 300 || !/^[A-Za-z0-9_-]{43}$/.test(grant.refresh_token) || !/^LABQA_[a-f0-9]{20}$/.test(grant.entity_code)) throw new Error('Respuesta LAB inválida');
    this.expiry = labExpiry(grant.access_token);
    this.labToken = grant.access_token; this.refreshHandle = grant.refresh_token; this.preferredEntity = grant.entity_code;
  }
  async loginLab(username: string, password: string): Promise<void> {
    if (!this.lab) throw new Error('LAB no disponible');
    this.logout(); const generation = this.generation;
    let grant: labAuth.LabGrant | undefined;
    try {
      grant = await labAuth.signIn(username, password);
      if (this.generation !== generation) throw new Error('Sesión finalizada');
      this.acceptGrant(grant); await this.me();
    } catch (error) {
      if (grant) void labAuth.signOut(grant.refresh_token).catch(() => {});
      if (generation === this.generation) this.logout();
      throw error;
    }
  }
  async maintainLabSession(): Promise<boolean> {
    if (!this.lab || !this.refreshHandle || this.renewing || this.secondsRemaining > 60) return this.loggedIn();
    const generation = this.generation; this.renewing = true;
    let grant: labAuth.LabGrant | undefined;
    try {
      grant = await labAuth.renew(this.refreshHandle);
      if (generation !== this.generation) {void labAuth.signOut(grant.refresh_token).catch(() => {}); return false;}
      this.acceptGrant(grant); return true;
    } catch {
      if (grant) void labAuth.signOut(grant.refresh_token).catch(() => {});
      if (generation === this.generation) this.logout();
      return false;
    } finally {this.renewing = false;}
  }

  async initialize(): Promise<void> {
    // Sin parámetros validados no se habilita el botón de inicio de sesión.
    this.config = null;
    if (this.lab) return;
    if (LAB_MODE) throw new Error('Origen LAB no autorizado');
    // Remove credentials left by v0.3; preserve only namespaced redirect state.
    for (const key of ['access_token','refresh_token','id_token','id_token_claims_obj','expires_at','access_token_stored_at','id_token_expires_at','id_token_stored_at','granted_scopes','session_state','nonce','PKCE_verifier']) sessionStorage.removeItem(key);
    const cfg = await firstValueFrom(this.http.get<RuntimeConfig>('/mtc-runtime-config.json',
      {headers: {'Cache-Control': 'no-store'}}).pipe(timeout(15000)));
    if (!cfg || !/^https:\/\/cognito-idp\.[A-Za-z0-9-]+\.amazonaws\.com(?:\.cn)?\/[A-Za-z0-9_-]+$/.test(cfg.issuer)
        || !/^[A-Za-z0-9_-]{5,100}$/.test(cfg.clientId)
        || !/^https:\/\/[A-Za-z0-9.-]+(?::\d+)?$/.test(cfg.apiBase)
        || !/^https:\/\/[A-Za-z0-9.-]+$/.test(cfg.authOrigin)
        || new URL(cfg.authOrigin).hostname === new URL(cfg.issuer).hostname) {
      throw new Error('La configuración institucional OIDC aún no está disponible');
    }
    this.oauth.setStorage(this.storage);
    this.oauth.configure({
      issuer: cfg.issuer, clientId: cfg.clientId,
      redirectUri: location.origin + '/',
      responseType: 'code', scope: 'openid profile mtc-wallet-provider/wallet.portal',
      // Cognito aloja /oauth2/authorize y /oauth2/token fuera del issuer del User Pool.
      // Se sustituye la comparación del host por la validación explícita de abajo.
      strictDiscoveryDocumentValidation: false, requireHttps: true,
      showDebugInformation: false,
    });
    // Inspeccionar los mismos metadatos que cargó la biblioteca; no hacer un segundo fetch.
    const loaded = await this.oauth.loadDiscoveryDocument();
    const discovered = loaded.info?.discoveryDocument as {
      issuer?: string; authorization_endpoint?: string; token_endpoint?: string;
      jwks_uri?: string; userinfo_endpoint?: string; end_session_endpoint?: string;
    } | undefined;
    const auth = cfg.authOrigin;
    if (!discovered || discovered.issuer !== cfg.issuer
        || discovered.authorization_endpoint !== auth + '/oauth2/authorize'
        || discovered.token_endpoint !== auth + '/oauth2/token'
        || discovered.jwks_uri !== cfg.issuer + '/.well-known/jwks.json'
        || (discovered.userinfo_endpoint && discovered.userinfo_endpoint !== auth + '/oauth2/userInfo')
        || (discovered.end_session_endpoint && discovered.end_session_endpoint !== auth + '/logout')) {
      throw new Error('El documento OIDC no corresponde al dominio institucional autorizado');
    }
    // El code flow solo empieza tras validar los destinos de autorización y token.
    try { await this.oauth.tryLoginCodeFlow(); }
    catch (error) { this.logout(); throw error; }
    finally { for (const key of ['nonce','PKCE_verifier','requested_route']) this.storage.removeItem(key); }
    this.config = cfg;
  }
  loggedIn(): boolean {return this.lab ? !!this.labToken && Date.now() < this.expiry : !!this.config && this.oauth.hasValidAccessToken();}
  login(): void {if (!LAB_MODE && this.config) this.oauth.initCodeFlow();}
  logout(): void {
    ++this.generation; this.labToken = ''; this.expiry = 0; this.preferredEntity = '';
    const handle = this.refreshHandle; this.refreshHandle = '';
    if (this.lab && handle) void labAuth.signOut(handle).catch(() => {});
    try { if (!LAB_MODE) this.oauth.logOut(true); } finally { this.storage.clear(); }
  }
  private api(path: string): string {
    if ((!this.lab && !this.config) || !this.loggedIn() || !path.startsWith('/') || path.startsWith('//'))
      throw new Error('Sesión institucional no disponible');
    return (this.lab ? '' : this.config!.apiBase) + '/api/v1/mtc/portal' + path;
  }
  private headers(): {Authorization: string} {
    return {Authorization: 'Bearer ' + (this.lab ? this.labToken : this.oauth.getAccessToken())};
  }
  private requestHeaders(): {Authorization: string; 'Idempotency-Key': string} {
    return {...this.headers(), 'Idempotency-Key': crypto.randomUUID().replace(/-/g, '')};
  }
  private entityPath(code: string): string {return '/entities/' + encodeURIComponent(code);}
  me(): Promise<Operator> {return this.request(this.http.get<Operator>(this.api('/me'), {headers: this.headers()}));}
  credentialEvents(page:number):Promise<CredentialEventAuditPage>{return this.request(this.http.get<CredentialEventAuditPage>(this.api('/governance/credential-events?page='+encodeURIComponent(page)),{headers:this.headers()}));}
  governanceProfiles(): Promise<GovernanceProfile[]> {return this.request(this.http.get<GovernanceProfile[]>(this.api('/governance/profiles'),{headers:this.headers()}));}
  governanceCurrent(id: string): Promise<GovernanceView> {return this.request(this.http.get<GovernanceView>(this.api('/governance/profiles/'+encodeURIComponent(id)),{headers:this.headers()}));}
  governanceHistory(id: string,before?: number): Promise<GovernanceDraft[]> {return this.request(this.http.get<GovernanceDraft[]>(this.api('/governance/profiles/'+encodeURIComponent(id)+'/history'+(before===undefined?'':'?before='+encodeURIComponent(before))),{headers:this.headers()}));}
  governanceSave(id: string,data: GovernanceSave): Promise<GovernanceView> {return this.request(this.http.post<GovernanceView>(this.api('/governance/profiles/'+encodeURIComponent(id)+'/drafts'),data,{headers:this.headers()}));}
  policyEntities(): Promise<Entity[]> {return this.request(this.http.get<Entity[]>(this.api('/governance/policy-entities'),{headers:this.headers()}));}
  policies(): Promise<Policy[]> {return this.request(this.http.get<Policy[]>(this.api('/governance/policies'),{headers:this.headers()}));}
  policySubmit(data:Proposal): Promise<Policy> {return this.request(this.http.post<Policy>(this.api('/governance/policies'),data,{headers:this.headers()}));}
  policyReview(id:string,decision:string,reason:string): Promise<Policy> {return this.request(this.http.post<Policy>(this.api('/governance/policies/'+encodeURIComponent(id)+'/review'),{decision,reason},{headers:this.headers()}));}
  policySimulate(id:string,optionalAccepted:string[]): Promise<{state:string;attributes:string[]}> {return this.request(this.http.post<{state:string;attributes:string[]}>(this.api('/governance/policies/'+encodeURIComponent(id)+'/simulate'),{optionalAccepted},{headers:this.headers()}));}
  governanceMetrics(): Promise<Record<string,number|string>> {return this.request(this.http.get<Record<string,number|string>>(this.api('/governance/metrics'),{headers:this.headers()}));}
  entities(): Promise<Entity[]> {return this.request(this.http.get<Entity[]>(this.api('/entities'), {headers: this.headers()}));}
  grants(code: string): Promise<Grant[]> {
    return this.request(this.http.get<Grant[]>(this.api(this.entityPath(code) + '/grants'), {headers: this.headers()}));
  }
  requests(code: string): Promise<WorkRequest[]> {
    return this.request(this.http.get<WorkRequest[]>(this.api('/requests?entity=' + encodeURIComponent(code)),
      {headers: this.headers()}));
  }
  devices(synthetic: boolean, q: string, page: number): Promise<DevicePage> {
    if (synthetic && !this.lab) throw new Error('Inventario LAB no disponible');
    return this.request(this.http.get<DevicePage>(this.api('/installations'+(synthetic?'/lab':'')+
      '?q='+encodeURIComponent(q)+'&page='+page), {headers:this.headers()}));
  }
  devicesByDocument(synthetic: boolean, dni: string, page: number): Promise<DevicePage> {
    if ((synthetic && !this.lab) || !/^[0-9]{8}$/.test(dni)) throw new Error('Filtro de documento inválido');
    return this.request(this.http.post<DevicePage>(this.api('/installations'+(synthetic?'/lab':'')+'/search-document'),
      {dni,page}, {headers:this.requestHeaders()}));
  }
  labDeviceHistory(runId: string): Promise<LabIssuanceHistory> {
    if (!this.lab || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(runId)) throw new Error('Registro LAB no disponible');
    return this.request(this.http.get<LabIssuanceHistory>(this.api('/installations/lab/history?runId='+encodeURIComponent(runId)),{headers:this.headers()}));
  }
  registerGrant(code: string, data: {dni: string; institutionalCode: string; unit: string; validUntil: string}): Promise<{id: string}> {
    return this.request(this.http.post<{id: string}>(this.api(this.entityPath(code) + '/requests/grants'),
      data, {headers: this.requestHeaders()}));
  }
  registerRevoke(code: string, id: string, version: number, reason: string): Promise<{id: string}> {
    return this.request(this.http.post<{id: string}>(this.api(this.entityPath(code) + '/requests/grants/' +
      encodeURIComponent(id) + '/revoke'), {version, reason}, {headers: this.requestHeaders()}));
  }
  registerLink(code: string, grantId: string, installationId: string): Promise<{id: string}> {
    return this.request(this.http.post<{id: string}>(this.api(this.entityPath(code) + '/requests/grants/' +
      encodeURIComponent(grantId) + '/installations'), {installationId}, {headers: this.requestHeaders()}));
  }
  registerInstitutionalUnlink(code: string, grantId: string, installationId: string, reason: string): Promise<{id: string}> {
    return this.request(this.http.post<{id: string}>(this.api(this.entityPath(code) + '/requests/grants/' +
      encodeURIComponent(grantId) + '/installations/revoke'), {installationId, reason},
      {headers: this.requestHeaders()}));
  }
  registerGlobalRevocation(id: string, reason: string): Promise<{id: string}> {
    return this.request(this.http.post<{id: string}>(this.api('/requests/installations/' +
      encodeURIComponent(id) + '/revoke'), {reason}, {headers: this.requestHeaders()}));
  }
  approveRequest(id: string): Promise<void> {
    return this.request(this.http.post<void>(this.api('/requests/' + encodeURIComponent(id) + '/approve'),
      {}, {headers: this.headers()}));
  }
  rejectRequest(id: string, reason: string): Promise<void> {
    return this.request(this.http.post<void>(this.api('/requests/' + encodeURIComponent(id) + '/reject'),
      {reason}, {headers: this.headers()}));
  }
  upload(code: string, file: File): Promise<ImportResult> {
    const data = new FormData(); data.append('file', file, file.name);
    return this.request(this.http.post<ImportResult>(this.api(this.entityPath(code) + '/imports'),
      data, {headers: this.requestHeaders()}));
  }
  imports(code: string): Promise<ImportResult[]> {
    return this.request(this.http.get<ImportResult[]>(this.api(this.entityPath(code) + '/imports'),
      {headers: this.headers()}));
  }
  applyImport(code: string, id: string): Promise<ImportResult> {
    return this.request(this.http.post<ImportResult>(this.api(this.entityPath(code) + '/imports/' +
      encodeURIComponent(id) + '/apply'), {}, {headers: this.headers()}));
  }
  rejectImport(code: string, id: string, reason: string): Promise<void> {
    return this.request(this.http.post<void>(this.api(this.entityPath(code) + '/imports/' +
      encodeURIComponent(id) + '/reject'), {reason}, {headers: this.headers()}));
  }
  operators(): Promise<OperatorRecord[]> {
    return this.request(this.http.get<OperatorRecord[]>(this.api('/operators'), {headers: this.headers()}));
  }
  createOperator(subject: string, roles: Role[]): Promise<{id: string}> {
    return this.request(this.http.post<{id: string}>(this.api('/operators'), {subject, roles}, {headers: this.headers()}));
  }
  updateRoles(id: string, roles: Role[]): Promise<void> {
    return this.request(this.http.put<void>(this.api('/operators/' + encodeURIComponent(id) + '/roles'),
      {roles}, {headers: this.headers()}));
  }
}
