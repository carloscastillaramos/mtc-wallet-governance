import {TestBed} from '@angular/core/testing';
import {GovernanceComponent} from './governance.component';
import {PortalApi} from './portal-api';
import {GovernanceProfile, GovernanceView} from './governance-model';
import {HttpErrorResponse} from '@angular/common/http';
describe('Gobernanza: borradores',()=>{
 const profile:GovernanceProfile={id:'MTC_MDL_AB',label:'A/B',format:'mso_mdoc',docType:'org.iso.18013.5.1.mDL',fields:[{id:'portrait',minimumRequired:true}]};
 const view:GovernanceView={profile,state:'DRAFT_NOT_PUBLISHABLE',current:{version:0,rules:{portrait:{presence:'REQUIRED',disclosure:'UNDECIDED'}},reason:null,createdBy:null,createdAt:null}};
 async function setup(){const api={governanceProfiles:jasmine.createSpy().and.resolveTo([profile]),governanceCurrent:jasmine.createSpy().and.resolveTo(view),governanceHistory:jasmine.createSpy().and.resolveTo([]),governanceSave:jasmine.createSpy().and.resolveTo({...view,current:{...view.current,version:1}})};
 await TestBed.configureTestingModule({imports:[GovernanceComponent],providers:[{provide:PortalApi,useValue:api}]}).compileComponents();
 const f=TestBed.createComponent(GovernanceComponent);f.detectChanges();await f.whenStable();f.detectChanges();return {f,c:f.componentInstance,api};}
 afterEach(()=>TestBed.resetTestingModule());
 it('bloquea edición de presencia mínima y no expone publicación',async()=>{const {f,c}=await setup();expect(f.nativeElement.textContent).toContain('BORRADOR NO PUBLICABLE');expect(f.nativeElement.querySelector('select[aria-label="Presencia portrait"]').disabled).toBeTrue();expect(c.canSave).toBeFalse();});
 it('persiste una nueva versión con versión esperada',async()=>{const {c,api}=await setup();spyOn(window,'confirm').and.returnValue(true);c.reason='Propuesta de prueba';await c.save();expect(api.governanceSave).toHaveBeenCalledWith(profile.id,{expectedVersion:0,rules:view.current.rules,reason:'Propuesta de prueba'});expect(c.view?.current.version).toBe(1);});
 it('no reintenta automáticamente un conflicto',async()=>{const {c,api}=await setup();spyOn(window,'confirm').and.returnValue(true);api.governanceSave.and.rejectWith(new HttpErrorResponse({status:409}));c.reason='Propuesta de prueba';await c.save();expect(api.governanceSave).toHaveBeenCalledTimes(1);expect(c.error).toContain('Otra versión');});
});
