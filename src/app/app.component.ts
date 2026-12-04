import {GovernanceComponent} from './governance.component';
import {mtcBuildIdentity} from './mtc-build-identity';
import {CommonModule} from '@angular/common';
import {Component, OnInit, OnDestroy, NgZone, inject, ViewChild, ElementRef} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {HttpErrorResponse} from '@angular/common/http';
import {PortalApi, Operator, Entity, Grant, ImportResult, WorkRequest, Role, OperatorRecord, DeviceRecord, LabIssuanceHistory} from './portal-api';

import {deviceLabel, accreditationLabel, relatedRequests} from './device-display';

type PortalSection = 'overview' | 'requests' | 'grants' | 'newGrant' | 'imports' | 'devices' | 'operators' | 'governance';

@Component({
  selector: 'mtc-root', standalone: true, imports: [CommonModule, FormsModule, GovernanceComponent],
  templateUrl: './app.component.html'
})
export class AppComponent implements OnInit, OnDestroy {
  readonly buildIdentity = mtcBuildIdentity;
  api = inject(PortalApi);
  operator: Operator | null = null;
  entities: Entity[] = [];
  grants: Grant[] = [];
  requests: WorkRequest[] = [];
  batches: ImportResult[] = [];
  operators: OperatorRecord[] = [];
  entity = '';
  busy = false;
  initializing = true;
  error = '';
  info = '';
  labUser = '';
  labPassword = '';
  private maintaining = false;
  draft = {dni: '', institutionalCode: '', unit: '', validUntil: ''};
  reason = '';
  decisionReason = '';
  deviceRows: DeviceRecord[] = [];
  selectedDevice: DeviceRecord | null = null;
  private deviceDialogElement?: HTMLDialogElement;
  @ViewChild('deviceDialog') set deviceDialog(ref: ElementRef<HTMLDialogElement> | undefined) {
    this.deviceDialogElement = ref?.nativeElement;
    if (this.deviceDialogElement && !this.deviceDialogElement.open) this.deviceDialogElement.showModal();
  }
  private deviceDialogReturnFocus: HTMLElement | null = null;
  selectedLabHistory: LabIssuanceHistory | null = null;
  private deviceDetailGeneration = 0;
  selectedLabHistoryLoading = false;
  selectedLabHistoryError = false;
  readonly deviceLabel = deviceLabel;
  readonly accreditationLabel = accreditationLabel;
  get deviceRequests(): WorkRequest[] {
    return this.selectedDevice?.kind === 'INSTITUTIONAL' ? relatedRequests(this.selectedDevice.id, this.requests) : [];
  }
  closeDevice(): void {
    if (this.deviceDialogElement?.open) this.deviceDialogElement.close();
    this.deviceDialogReturnFocus?.focus(); this.deviceDialogReturnFocus = null;
    this.deviceDetailGeneration++;
    this.selectedDevice = null; this.selectedLabHistory = null;
    this.selectedLabHistoryLoading = false; this.selectedLabHistoryError = false;
  }
  async selectDevice(row: DeviceRecord): Promise<void> {
    if (!this.operator || !this.show('devices') || this.busy || !this.deviceRows.includes(row)) return;
    this.closeDevice(); this.deviceDialogReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null; this.selectedDevice = row;
    if (row.kind !== 'ANDROID_LAB' || !this.api.lab) return;
    const operator = this.operator, generation = this.deviceDetailGeneration;
    this.selectedLabHistoryLoading = true;
    try {
      const history = await this.api.labDeviceHistory(row.id);
      if (this.deviceDetailGeneration === generation && this.selectedDevice === row && this.operator === operator) this.selectedLabHistory = history;
    } catch {
      if (this.deviceDetailGeneration === generation && this.selectedDevice === row && this.operator === operator) this.selectedLabHistoryError = true;
    } finally {
      if (this.deviceDetailGeneration === generation && this.selectedDevice === row && this.operator === operator) this.selectedLabHistoryLoading = false;
    }
  }
  deviceSearch = '';
  deviceDocumentMode = false;
  deviceDocument = '';
  setDeviceDocumentMode(value: boolean): void {
    this.deviceDocumentMode = value && this.superAdmin();
    this.deviceDocument = ''; this.deviceSearch = ''; this.devicePage = 0;
    this.deviceRows = []; this.deviceHasMore = false; this.deviceLoaded = false; this.closeDevice();
  }
  devicePage = 0;
  deviceHasMore = false;
  deviceSynthetic = false;
  deviceLoaded = false;
  installationRevoke = {id: '', reason: ''};
  institutionalRevoke = {grantId: '', installationId: '', reason: ''};
  deviceLink = {grantId: '', installationId: ''};
  newOperator = {subject: '', superAdmin: false, registrador: true, aprobador: false, governance: false};
  pendingRoles: {[operatorId: string]: {superAdmin: boolean; registrador: boolean; aprobador: boolean; governance: boolean}} = {};

  tab: PortalSection = 'overview';
  readonly tabs: {id: PortalSection; label: string; description: string}[] = [
    {id:'overview', label:'Inicio', description:'Resumen de operaciones y accesos rápidos.'},
    {id:'requests', label:'Solicitudes', description:'Bandeja de registro, aprobación y rechazo de todas las entidades.'},
    {id:'grants', label:'Verificadores', description:'Consulta del padrón y solicitudes de revocación de permisos.'},
    {id:'newGrant', label:'Alta individual', description:'Registro de un nuevo verificador para aprobación.'},
    {id:'imports', label:'Importación Excel', description:'Registro y decisión de lotes de verificadores.'},
    {id:'devices', label:'Dispositivos', description:'Inventario, acreditación, vinculación y revocación de instalaciones.'},
    {id:'governance', label:'Gobernanza', description:'Catálogo, atributos y versiones de borrador no publicables.'},
    {id:'operators', label:'Operadores MTC', description:'Administración de operadores y roles institucionales.'}
  ];
  requestStatus: 'ALL' | WorkRequest['status'] = 'PENDING';
  requestEntity = 'ALL';
  requestPage = 1;
  readonly pageSize = 15;
  get visibleTabs() { return this.tabs.filter(t => this.canOpen(t.id)); }
  get currentSection() { return this.tabs.find(t => t.id === this.tab)!; }
  canOpen(tab: PortalSection): boolean {
    return !!this.operator && (tab === 'governance' ? this.canGovern() : tab === 'overview' ? true : tab === 'operators' ? this.superAdmin() :
      tab === 'newGrant' ? this.canRegister() : this.canMesa());
  }
  navigate(tab: PortalSection): void {
    if (this.busy || !this.canOpen(tab)) return;
    if (this.tab !== tab) {this.decisionReason = ''; this.closeDevice(); this.deviceDocument = ''; this.deviceDocumentMode = false;}
    this.tab = tab;
    if (tab === 'devices') {this.deviceSynthetic = !!this.api.lab; void this.loadDevices(0);}
  }
  selectDeviceSource(synthetic: boolean): void {
    if (this.busy || (synthetic && !this.api.lab)) return;
    this.deviceSynthetic = synthetic; this.setDeviceDocumentMode(false); void this.loadDevices(0);
  }
  async loadDevices(page: number): Promise<void> {
    if (!this.operator || !this.show('devices') || this.busy || page < 0 || page > 200) return;
    if (this.deviceDocumentMode && (!this.superAdmin() || !/^[0-9]{8}$/.test(this.deviceDocument))) return;
    this.closeDevice(); this.deviceRows = []; this.deviceHasMore = false; this.deviceLoaded = false;
    const operator = this.operator;
    await this.run(async () => {
      const result = this.deviceDocumentMode ? await this.api.devicesByDocument(this.deviceSynthetic, this.deviceDocument, page) : await this.api.devices(this.deviceSynthetic, this.deviceSearch.trim(), page);
      if (this.operator !== operator) return;
      this.deviceRows = result.items; this.devicePage = page;
      this.deviceHasMore = result.hasMore; this.deviceLoaded = true;
    });
  }
  get pendingCount(): number { return this.requests.filter(r => r.status === 'PENDING').length; }
  get filteredRequests(): WorkRequest[] {
    return this.requests.filter(r => (this.requestStatus === 'ALL' || r.status === this.requestStatus) &&
      (this.requestEntity === 'ALL' || (this.requestEntity === 'GLOBAL' ? !r.entityCode : r.entityCode === this.requestEntity)));
  }
  get requestPageCount(): number { return Math.max(1, Math.ceil(this.filteredRequests.length / this.pageSize)); }
  get requestRows(): WorkRequest[] {
    const start = (Math.min(this.requestPage, this.requestPageCount) - 1) * this.pageSize;
    return this.filteredRequests.slice(start, start + this.pageSize);
  }
  resetRequestPage(): void { this.requestPage = 1; this.decisionReason = ''; }
  changeRequestPage(delta: number): void {
    this.requestPage = Math.max(1, Math.min(this.requestPageCount, this.requestPage + delta));
    this.decisionReason = '';
  }
  private zone = inject(NgZone);
  private clock?: ReturnType<typeof setInterval>;
  ngOnInit(): void {
    this.zone.runOutsideAngular(() => { this.clock = setInterval(() => { if (this.operator) this.zone.run(() => void this.tickSession()); }, 1000); });
    void this.init();
  }
  ngOnDestroy(): void { clearInterval(this.clock); }
  logout(): void {
    this.api.logout(); this.labPassword = ''; this.operator = null; this.entities = []; this.grants = []; this.requests = [];
    this.batches = []; this.operators = []; this.pendingRoles = {}; this.entity = ''; this.tab = 'overview'; this.requestStatus = 'PENDING'; this.requestEntity = 'ALL'; this.requestPage = 1;
    this.draft = {dni: '', institutionalCode: '', unit: '', validUntil: ''};
    this.closeDevice(); this.deviceRows = []; this.deviceSearch = ''; this.deviceDocument = ''; this.deviceDocumentMode = false; this.devicePage = 0; this.deviceHasMore = false; this.deviceSynthetic = false; this.deviceLoaded = false;
    this.reason = ''; this.decisionReason = ''; this.installationRevoke = {id: '', reason: ''};
    this.institutionalRevoke = {grantId: '', installationId: '', reason: ''};
    this.deviceLink = {grantId: '', installationId: ''};
    this.newOperator = {subject: '', superAdmin: false, registrador: true, aprobador: false, governance: false};
    this.error = ''; this.info = 'Sesión local cerrada.';
  }
  private async tickSession(): Promise<void> {
    if (!this.operator || this.maintaining) return;
    if (this.api.lab && !this.busy && this.api.secondsRemaining <= 60) {
      this.maintaining = true;
      try {if (!await this.api.maintainLabSession() && this.operator && !this.api.loggedIn()) this.logout();}
      finally {this.maintaining = false;}
    } else if (!this.api.loggedIn()) this.logout();
  }
  async loginLab(): Promise<void> {
    if (!this.api.lab || this.busy || !this.labUser || !this.labPassword) return;
    const username = this.labUser.trim(), password = this.labPassword;
    this.logout(); this.busy = true;
    try {await this.api.loginLab(username, password);}
    catch {this.error = 'Usuario o contraseña LAB inválidos, o laboratorio no disponible.'; return;}
    finally {this.labPassword = ''; this.busy = false;}
    await this.refresh();
  }
  show(tab: typeof this.tab): boolean { return this.tab === tab && this.canOpen(tab); }
  async init(): Promise<void> {
    this.initializing = true;
    try {
      await this.api.initialize();
      if (this.api.loggedIn()) await this.refresh();
    } catch {
      this.error = 'No se puede iniciar: faltan configuración institucional o servicios de autenticación.';
    } finally {
      this.initializing = false;
    }
  }
  async refresh(): Promise<void> {
    await this.run(async () => {
      this.operator = await this.api.me();
      if (!this.canOpen(this.tab)) this.tab = 'overview';
      if (!this.canMesa()) {this.entities=[];this.grants=[];this.requests=[];this.batches=[];this.operators=[];this.pendingRoles={};this.entity='';this.closeDevice();return;}
      this.entities = await this.api.entities();
      if (!this.entities.some(e => e.code === this.entity)) this.entity = this.entities.find(e => e.code === this.api.preferredEntity)?.code || this.entities[0]?.code || '';
      await this.load();
      if (this.superAdmin()) await this.loadOperators();
    });
  }
  async load(): Promise<void> {
    if (!this.entity) {this.grants = []; this.requests = []; this.batches = []; return;}
    const current = this.entity;
    const [grants, requests, batches] = await Promise.all([
      this.api.grants(current), this.api.requests(''), this.api.imports(current)
    ]);
    if (this.entity === current) {
      this.grants = grants;
      this.requests = requests;
      this.requestPage = Math.min(this.requestPage, this.requestPageCount);
      this.batches = batches;
    }
  }
  async selectEntity(): Promise<void> {
    this.draft = {dni: '', institutionalCode: '', unit: '', validUntil: ''};
    this.reason = ''; this.decisionReason = '';
    this.grants = []; this.batches = [];
    this.deviceLink = {grantId: '', installationId: ''};
    this.institutionalRevoke = {grantId: '', installationId: '', reason: ''};
    await this.run(() => this.load());
  }
  canGovern(): boolean {return !!this.operator && (this.superAdmin() || this.operator.roles.includes('GOVERNANCE_ADMIN'));}
  canMesa(): boolean {return this.canRegister() || this.canApprove();}
  canRegister(): boolean {return !!this.operator && (this.superAdmin() || this.operator.roles.includes('MESA_PARTES_REGISTRADOR'));}
  canApprove(): boolean {return !!this.operator && (this.superAdmin() || this.operator.roles.includes('MESA_PARTES_APROBADOR'));}
  superAdmin(): boolean {return !!this.operator?.roles.includes('SUPER_ADMIN');}
  roleLabel(): string {return this.operator?.roles.join(' · ') || '';}

  async createGrant(): Promise<void> {
    if (!this.canRegister() || !this.entity) return;
    await this.run(async () => {
      if (!/^\d{8}$/.test(this.draft.dni)) throw new Error('El DNI debe tener ocho dígitos');
      await this.api.registerGrant(this.entity, this.draft);
      this.draft = {dni: '', institutionalCode: '', unit: '', validUntil: ''};
      await this.load();
      this.info = 'Solicitud de alta registrada. El verificador todavía no está habilitado.';
    });
  }
  async revoke(grant: Grant): Promise<void> {
    if (!this.canRegister() || !this.reason.trim() || this.reason.length > 300 ||
        !window.confirm('¿Registrar una SOLICITUD de revocación? Aún no se revocará el permiso.')) return;
    await this.run(async () => {
      await this.api.registerRevoke(this.entity, grant.id, grant.version, this.reason);
      this.reason = ''; await this.load();
      this.info = 'Revocación pendiente de aprobación; el permiso conserva su estado actual.';
    });
  }
  async linkInstallation(): Promise<void> {
    if (!this.canRegister() || !this.entity ||
        !this.isUuid(this.deviceLink.grantId) || !this.isUuid(this.deviceLink.installationId) ||
        !window.confirm('¿Solicitar vinculación de la instalación al verificador?')) return;
    await this.run(async () => {
      await this.api.registerLink(this.entity, this.deviceLink.grantId, this.deviceLink.installationId);
      this.deviceLink = {grantId: '', installationId: ''};
      await this.load();
      this.info = 'Vinculación pendiente de aprobación; todavía no fue aplicada.';
    });
  }
  async revokeInstitutionalInstallation(): Promise<void> {
    if (!this.canRegister() || !this.entity ||
        !this.isUuid(this.institutionalRevoke.grantId) ||
        !this.isUuid(this.institutionalRevoke.installationId) ||
        !this.institutionalRevoke.reason.trim() ||
        !window.confirm('¿Registrar solicitud de revocación del vínculo institucional? La Wallet personal permanecerá habilitada.')) return;
    await this.run(async () => {
      await this.api.registerInstitutionalUnlink(this.entity,
        this.institutionalRevoke.grantId, this.institutionalRevoke.installationId,
        this.institutionalRevoke.reason);
      this.institutionalRevoke = {grantId: '', installationId: '', reason: ''};
      this.info = 'Solicitud de revocación institucional pendiente de aprobación.';
      await this.load();
    });
  }
  canDecide(request: WorkRequest): boolean {
    return this.canApprove() && (request.action !== 'INSTALLATION_REVOKE' || this.superAdmin());
  }
  async revokeInstallation(): Promise<void> {
    if (!this.superAdmin() || !this.isUuid(this.installationRevoke.id) ||
        !this.installationRevoke.reason.trim() || this.installationRevoke.reason.length > 300 ||
        !window.confirm('¿Registrar solicitud de revocación global? No será efectiva hasta aprobarse.')) return;
    await this.run(async () => {
      await this.api.registerGlobalRevocation(this.installationRevoke.id, this.installationRevoke.reason);
      this.installationRevoke = {id: '', reason: ''};
      this.info = 'Solicitud de revocación global registrada. Pendiente de aprobación.';
      await this.load();
    });
  }
  async approveRequest(request: WorkRequest): Promise<void> {
    if (!this.canDecide(request) || request.status !== 'PENDING' ||
        !window.confirm('¿APROBAR y APLICAR este cambio al padrón vigente?')) return;
    await this.run(async () => {
      await this.api.approveRequest(request.id);
      await this.load();
      this.info = 'Solicitud aprobada y cambio persistido.';
    });
  }
  async rejectRequest(request: WorkRequest): Promise<void> {
    if (!this.canDecide(request) || request.status !== 'PENDING' || !this.decisionReason.trim()) return;
    await this.run(async () => {
      await this.api.rejectRequest(request.id, this.decisionReason.trim());
      this.decisionReason = '';
      await this.load(); this.info = 'Solicitud rechazada sin modificar el padrón.';
    });
  }
  async upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.item(0);
    if (!file || !this.canRegister() || !this.entity) return;
    if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > 1_048_576) {
      this.error = 'Selecciona un XLSX de hasta 1 MB'; return;
    }
    await this.run(async () => {
      await this.api.upload(this.entity, file);
      await this.load();
      this.info = 'Lote validado y pendiente. Ningún registro ha sido aplicado.';
      input.value = '';
    });
  }
  async applyImport(batch: ImportResult): Promise<void> {
    if (!this.canApprove() || batch.status !== 'VALIDATED' ||
        !window.confirm('¿APROBAR y aplicar las altas del lote al padrón vigente?')) return;
    await this.run(async () => {
      await this.api.applyImport(this.entity, batch.id);
      await this.load(); this.info = 'Lote aprobado y cambios persistidos.';
    });
  }
  async rejectImport(batch: ImportResult): Promise<void> {
    if (!this.canApprove() || batch.status !== 'VALIDATED' || !this.decisionReason.trim()) return;
    await this.run(async () => {
      await this.api.rejectImport(this.entity, batch.id, this.decisionReason.trim());
      this.decisionReason = '';
      await this.load(); this.info = 'Lote rechazado sin cambios efectivos.';
    });
  }
  async loadOperators(): Promise<void> {
    if (!this.superAdmin()) return;
    this.operators = await this.api.operators();
    this.pendingRoles = Object.fromEntries(this.operators.map(op => [op.id, {
      superAdmin: op.roles.includes('SUPER_ADMIN'),
      registrador: op.roles.includes('MESA_PARTES_REGISTRADOR'),
      aprobador: op.roles.includes('MESA_PARTES_APROBADOR'),
      governance: op.roles.includes('GOVERNANCE_ADMIN')
    }]));
  }
  async createOperator(): Promise<void> {
    if (!this.superAdmin() || !this.newOperator.subject.trim()) return;
    await this.run(async () => {
      await this.api.createOperator(this.newOperator.subject.trim(), this.rolesOf(this.newOperator));
      this.newOperator = {subject: '', superAdmin: false, registrador: true, aprobador: false, governance: false};
      await this.loadOperators();
      this.info = 'Operador MTC creado con los roles seleccionados.';
    });
  }
  async saveRoles(op: OperatorRecord): Promise<void> {
    const roles = this.pendingRoles[op.id];
    if (!this.superAdmin() || !roles || !window.confirm('¿Actualizar roles del operador MTC?')) return;
    await this.run(async () => {
      await this.api.updateRoles(op.id, this.rolesOf(roles));
      await this.loadOperators(); this.info = 'Roles del operador actualizados.';
    });
  }
  private rolesOf(flags: {superAdmin: boolean; registrador: boolean; aprobador: boolean; governance: boolean}): Role[] {
    const values: Role[] = [];
    if (flags.superAdmin) values.push('SUPER_ADMIN');
    if (flags.registrador) values.push('MESA_PARTES_REGISTRADOR');
    if (flags.aprobador) values.push('MESA_PARTES_APROBADOR');
    if (flags.governance) values.push('GOVERNANCE_ADMIN');
    if (!values.length) throw new Error('Seleccione por lo menos un rol');
    return values;
  }
  private isUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  }
  private async run(fn: () => Promise<void>): Promise<void> {
    if (this.busy) return;
    this.busy = true; this.error = ''; this.info = '';
    try {await fn();}
    catch (e) {
      if (e instanceof HttpErrorResponse) {
        if (e.status === 401) { this.logout(); this.error = 'La sesión institucional venció o no es válida. Vuelve a ingresar.'; }
        else if (e.status === 403) this.error = 'Operación no autorizada para los roles asignados.';
        else if (e.status === 409) this.error = 'La solicitud o el registro cambió de estado. Actualiza la bandeja.';
        else if (e.status === 400) this.error = 'Datos inválidos o incompletos. Revisa el formulario.';
        else this.error = 'No se pudo contactar con el servicio institucional.';
      } else {
        this.error = 'No se pudo completar la operación. Comprueba los datos y vuelve a intentar.';
      }
    }
    finally {this.busy = false;}
  }
}
