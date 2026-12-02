import {TestBed} from '@angular/core/testing';
import {AppComponent} from './app.component';
import {PortalApi, Role, WorkRequest, DeviceRecord} from './portal-api';

describe('Portal de Verificadores - doble control por rol', () => {
  const request: WorkRequest = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', entityCode: 'MTC', action: 'GRANT_CREATE',
    resourceId: null, status: 'PENDING', requestedBy: 'registrador',
    requestedAt: '2026-11-25T00:00:00Z', decidedBy: null, decidedAt: null,
    decisionReason: null, appliedResourceId: null
  };

  function createApi(roles: Role[]) {
    return {
      lab: false,
      devices: jasmine.createSpy('devices').and.resolveTo({items: [], hasMore: false}),
      devicesByDocument: jasmine.createSpy('devicesByDocument').and.resolveTo({items: [], hasMore: false}),
      labDeviceHistory: jasmine.createSpy('labDeviceHistory').and.resolveTo({items: [], hasMore: false}),
      config: {issuer: 'test', apiBase: 'test', clientId: 'test', authOrigin: 'test'},
      loggedIn: jasmine.createSpy('loggedIn').and.returnValue(true),
      initialize: jasmine.createSpy('initialize').and.resolveTo(undefined),
      me: jasmine.createSpy('me').and.resolveTo({id: 'id', issuer: 'issuer', subject: 'mtc-operator', roles}),
      entities: jasmine.createSpy('entities').and.resolveTo([{id: 'entity-id', code: 'MTC', name: 'MTC'}]),
      grants: jasmine.createSpy('grants').and.resolveTo([]),
      requests: jasmine.createSpy('requests').and.resolveTo([request]),
      imports: jasmine.createSpy('imports').and.resolveTo([]),
      operators: jasmine.createSpy('operators').and.resolveTo([]),
      registerGrant: jasmine.createSpy('registerGrant').and.resolveTo({id: 'request-id'}),
      approveRequest: jasmine.createSpy('approveRequest').and.resolveTo(undefined),
      rejectRequest: jasmine.createSpy('rejectRequest').and.resolveTo(undefined),
      logout: jasmine.createSpy('logout')
    };
  }

  async function setup(roles: Role[]) {
    const api = createApi(roles);
    await TestBed.configureTestingModule({
      imports: [AppComponent], providers: [{provide: PortalApi, useValue: api}]
    }).compileComponents();
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return {fixture, component: fixture.componentInstance, api};
  }

  afterEach(() => TestBed.resetTestingModule());

  it('APROBADOR consulta inventario sin adquirir permisos de registro', async () => {
    const {fixture, component, api} = await setup(['MESA_PARTES_APROBADOR']);
    component.navigate('devices'); await fixture.whenStable(); fixture.detectChanges();
    expect(api.devices).toHaveBeenCalledWith(false, '', 0);
    expect(fixture.nativeElement.textContent).toContain('Inventario de dispositivos registrados');
    expect(component.canRegister()).toBeFalse();
  });
  it('LAB consulta su inventario separado', async () => {
    const {fixture, component, api} = await setup(['SUPER_ADMIN']);
    api.lab = true;
    component.navigate('devices'); await fixture.whenStable(); fixture.detectChanges();
    expect(api.devices).toHaveBeenCalledWith(true, '', 0);
    expect(fixture.nativeElement.textContent).toContain('No es una instalación institucional');
  });
  it('muestra ficha LAB e historial sin otorgar permisos y la limpia al salir', async () => {
    const {fixture,component,api} = await setup(['MESA_PARTES_APROBADOR']);
    api.lab = true;
    const row: DeviceRecord = {id:'77148bcc-3e38-4969-a051-b9870fc2fc63',kind:'ANDROID_LAB',platform:'ANDROID',application:'pe.gob.mtc.bdigital.lab',status:'LAB_REGISTERED',assurance:'SYNTHETIC_LAB_ONLY',accreditation:'SYNTHETIC_BOUND',maskedDocument:'••••0001',activeVerifierLinks:0,consumedLabAuthorizations:2,createdAt:'2026-11-29T14:49:00Z',updatedAt:'2026-11-29T14:49:00Z'};
    api.devices.and.resolveTo({items:[row],hasMore:false});
    api.labDeviceHistory.and.resolveTo({items:[{runId:row.id,format:'SD-JWT',createdAt:row.createdAt,authorizedAt:row.createdAt,consumedAt:row.createdAt}],hasMore:false});
    component.navigate('devices'); await fixture.whenStable();
    await component.selectDevice(row); fixture.detectChanges();
    expect(api.labDeviceHistory).toHaveBeenCalledWith(row.id);
    expect(fixture.nativeElement.textContent).toContain('Identidad sintética vinculada');
    expect(fixture.nativeElement.textContent).toContain('29/11/2026 09:49');
    expect(fixture.nativeElement.textContent).toContain('SD-JWT');
    expect(fixture.nativeElement.querySelector('dialog[open]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('••••0001');
    expect(component.canRegister()).toBeFalse();
    component.navigate('overview'); expect(component.selectedDevice).toBeNull();
  });
  it('busca documento exacto solo con super-admin', async () => {
    const {fixture,component,api} = await setup(['SUPER_ADMIN']);
    api.lab = true; component.navigate('devices'); await fixture.whenStable();
    component.setDeviceDocumentMode(true); component.deviceDocument='00000001';
    await component.loadDevices(0);
    expect(api.devicesByDocument).toHaveBeenCalledWith(true,'00000001',0);
    component.deviceDocument='123'; await component.loadDevices(0);
    expect(api.devicesByDocument).toHaveBeenCalledTimes(1);
  });
  it('REGISTRADOR puede registrar, pero no tiene botones de aprobación', async () => {
    const {fixture, component} = await setup(['MESA_PARTES_REGISTRADOR']);
    expect(component.canRegister()).toBeTrue();
    expect(component.canApprove()).toBeFalse();
    component.navigate('newGrant'); fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    expect(html.textContent).toContain('Registrar alta individual');
    expect(html.querySelectorAll('button').length).toBeGreaterThan(0);
    expect(Array.from(html.querySelectorAll('button')).some(b => b.textContent?.includes('Aprobar y aplicar'))).toBeFalse();
  });

  it('APROBADOR tiene acceso a la bandeja pero no al formulario de alta', async () => {
    const {fixture, component} = await setup(['MESA_PARTES_APROBADOR']);
    expect(component.canRegister()).toBeFalse();
    expect(component.canApprove()).toBeTrue();
    component.navigate('requests'); fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    expect(html.textContent).not.toContain('Registrar alta individual');
    expect(Array.from(html.querySelectorAll('button')).some(b => b.textContent?.includes('Aprobar y aplicar'))).toBeTrue();
  });

  it('el mismo operador puede registrar y aprobar cuando acumula ambos roles', async () => {
    const {component, api} = await setup(['MESA_PARTES_REGISTRADOR', 'MESA_PARTES_APROBADOR']);
    expect(component.canRegister()).toBeTrue();
    expect(component.canApprove()).toBeTrue();
    component.draft = {dni: '00000000', institutionalCode: 'LAB', unit: 'Prueba', validUntil: '2026-12-31'};
    await component.createGrant();
    expect(api.registerGrant).toHaveBeenCalled();
    spyOn(window, 'confirm').and.returnValue(true);
    await component.approveRequest(request);
    expect(api.approveRequest).toHaveBeenCalledWith(request.id);
  });

  it('un usuario autenticado sin autorización tiene salida visible', async () => {
    const api = createApi([]);
    api.me.and.rejectWith(new Error('403 Forbidden'));
    await TestBed.configureTestingModule({
      imports: [AppComponent], providers: [{provide: PortalApi, useValue: api}]
    }).compileComponents();
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    expect(html.textContent).toContain('Acceso institucional no habilitado');
    expect(Array.from(html.querySelectorAll('button')).some(b => b.textContent?.includes('Cerrar sesión y cambiar de cuenta'))).toBeTrue();
  });
  it('no permite decidir revocaciones globales sin SUPER_ADMIN', async () => {
    const {component, api} = await setup(['MESA_PARTES_APROBADOR']);
    const global = {...request, action: 'INSTALLATION_REVOKE', entityCode: null};
    expect(component.canDecide(global)).toBeFalse();
    await component.approveRequest(global);
    expect(api.approveRequest).not.toHaveBeenCalled();
  });
  it('limpia datos y borradores al cerrar sesión', async () => {
    const {component, api} = await setup(['SUPER_ADMIN']);
    component.draft.dni = '00000000'; component.reason = 'sintético';
    component.logout();
    expect(api.logout).toHaveBeenCalled();
    expect(component.operator).toBeNull();
    expect(component.requests).toEqual([]);
    expect(component.entities).toEqual([]);
    expect(component.draft.dni).toBe('');
    expect(component.reason).toBe('');
  });
  it('inicia en resumen y muestra un único módulo operativo', async () => {
    const {fixture, component} = await setup(['SUPER_ADMIN']);
    const html = fixture.nativeElement as HTMLElement;
    expect(component.tab).toBe('overview');
    expect(html.querySelector('[aria-label="Resumen"]')).not.toBeNull();
    expect(html.textContent).not.toContain('Solicitudes registradas y bandeja de aprobación');
    component.navigate('requests'); fixture.detectChanges();
    expect(html.querySelector('[aria-label="Resumen"]')).toBeNull();
    expect(html.textContent).toContain('Solicitudes registradas y bandeja de aprobación');
    expect(html.textContent).not.toContain('Registrar alta individual');
    component.navigate('newGrant'); fixture.detectChanges();
    expect(html.textContent).toContain('Registrar alta individual');
    expect(html.textContent).not.toContain('Solicitudes registradas y bandeja de aprobación');
  });
  it('no ofrece módulos de registro ni operadores a un aprobador', async () => {
    const {component} = await setup(['MESA_PARTES_APROBADOR']);
    expect(component.visibleTabs.map(t => t.id)).not.toContain('newGrant');
    expect(component.visibleTabs.map(t => t.id)).toContain('devices');
    expect(component.visibleTabs.map(t => t.id)).not.toContain('governance');
    expect(component.visibleTabs.map(t => t.id)).not.toContain('operators');
    component.navigate('operators');
    expect(component.tab).toBe('overview');
  });
  it('gobernanza sola no consulta padrón ni permite Mesa de Partes', async () => {
    const {component,api}=await setup(['GOVERNANCE_ADMIN']);
    expect(component.visibleTabs.map(t=>t.id)).toEqual(['overview','governance']);
    expect(api.entities).not.toHaveBeenCalled();
    expect(component.canRegister()).toBeFalse();expect(component.canApprove()).toBeFalse();
    component.navigate('devices');expect(component.tab).toBe('overview');
  });
  it('super-admin puede ingresar a gobernanza sin perder Mesa de Partes', async () => {
    const {component}=await setup(['SUPER_ADMIN']);
    expect(component.canOpen('governance')).toBeTrue();expect(component.canOpen('requests')).toBeTrue();
  });
  it('pagina, filtra pendientes y permite consultar el historial y las globales', async () => {
    const {component} = await setup(['SUPER_ADMIN']);
    component.requests = Array.from({length: 32}, (_, i) => ({...request, id: String(i)}));
    component.requests.push({...request, id:'decidida', status:'APPROVED'},
      {...request, id:'global', entityCode:null, action:'INSTALLATION_REVOKE'});
    expect(component.pendingCount).toBe(33);
    expect(component.requestPageCount).toBe(3);
    expect(component.requestRows.length).toBe(15);
    component.changeRequestPage(1); expect(component.requestRows[0].id).toBe('15');
    component.changeRequestPage(1); expect(component.requestRows.length).toBe(3);
    component.requestStatus = 'APPROVED'; component.resetRequestPage();
    expect(component.requestRows.map(r => r.id)).toEqual(['decidida']);
    component.requestStatus = 'ALL'; component.requestEntity = 'GLOBAL'; component.resetRequestPage();
    expect(component.requestRows.map(r => r.id)).toEqual(['global']);
  });
  it('limpia formularios de la entidad anterior al cambiar de contexto', async () => {
    const {component} = await setup(['SUPER_ADMIN']);
    component.deviceLink.grantId = 'anterior'; component.draft.dni = '00000000';
    component.reason = 'anterior'; component.entity = 'OTRA';
    await component.selectEntity();
    expect(component.deviceLink.grantId).toBe(''); expect(component.draft.dni).toBe('');
    expect(component.reason).toBe('');
  });
  it('ofrece la plantilla XLSX junto a la carga masiva solo en el módulo de importación', async () => {
    const {fixture, component} = await setup(['MESA_PARTES_REGISTRADOR']);
    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('a[download]')).toBeNull();
    component.navigate('imports'); fixture.detectChanges();
    const link = html.querySelector<HTMLAnchorElement>('a[download]');
    expect(link?.getAttribute('href')).toBe('plantillas/plantilla_verificadores_mtc.xlsx');
    expect(link?.download).toBe('plantilla_verificadores_mtc.xlsx');
    expect(link?.textContent).toContain('Descargar plantilla Excel');
    expect(link?.closest('section')?.querySelector('input[accept=".xlsx"]')).not.toBeNull();
    component.navigate('newGrant'); fixture.detectChanges();
    expect(html.querySelector('a[download]')).toBeNull();
  });
  it('no ofrece la carga ni su plantilla al operador exclusivamente aprobador', async () => {
    const {fixture, component} = await setup(['MESA_PARTES_APROBADOR']);
    component.navigate('imports'); fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('a[download]')).toBeNull();
    expect(html.querySelector('input[accept=".xlsx"]')).toBeNull();
  });

  it('LAB presenta usuario y contraseña en lugar de cargar JWT y selecciona su entidad de trabajo', async () => {
    const api = createApi(['SUPER_ADMIN']) as any;
    api.lab = true; api.secondsRemaining = 300;
    api.preferredEntity = 'LABQA_00000000000000008666';
    api.loggedIn.and.returnValue(false);
    api.entities.and.resolveTo([{id:'old',code:'OLD',name:'Anterior'},{id:'new',code:api.preferredEntity,name:'LAB'}]);
    api.loginLab = jasmine.createSpy('loginLab').and.callFake(async () => {api.loggedIn.and.returnValue(true);});
    await TestBed.configureTestingModule({imports:[AppComponent],providers:[{provide:PortalApi,useValue:api}]}).compileComponents();
    const fixture=TestBed.createComponent(AppComponent);fixture.detectChanges();await fixture.whenStable();fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#lab-user')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('input[type="password"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('input[accept=".jwt"]')).toBeNull();
    const component=fixture.componentInstance;component.labUser='super-admin';component.labPassword='synthetic-only';
    await component.loginLab();fixture.detectChanges();
    expect(api.loginLab).toHaveBeenCalledWith('super-admin','synthetic-only');
    expect(component.labPassword).toBe('');expect(component.entity).toBe(api.preferredEntity);
  });

});
