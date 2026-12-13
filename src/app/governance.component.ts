import {CredentialEventsComponent} from './credential-events.component';
import {GovernanceRequestsComponent} from './governance-requests.component';
import {CommonModule} from '@angular/common';
import {Component, OnInit, OnDestroy, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {HttpErrorResponse} from '@angular/common/http';
import {PortalApi} from './portal-api';
import {GovernanceProfile, GovernanceView, GovernanceDraft, Rule, validRules} from './governance-model';
@Component({selector:'mtc-governance',standalone:true,imports:[CommonModule,FormsModule,GovernanceRequestsComponent,CredentialEventsComponent],templateUrl:'./governance.component.html'})
export class GovernanceComponent implements OnInit,OnDestroy {
  private api=inject(PortalApi);
  private alive=true;
  showPolicies=false;
  showCredentialEvents=false;
  profiles: GovernanceProfile[]=[];
  selected=''; view: GovernanceView|null=null; history: GovernanceDraft[]=[]; hasMore=false;
  rules: Record<string,Rule>={}; reason=''; busy=false; error=''; info=''; historical: GovernanceDraft|null=null;
  get canSave(): boolean {return !!this.view && !this.historical && validRules(this.view.profile,this.rules) && this.reason.trim().length>=10 && this.reason.trim().length<=300 && !this.busy;}
  ngOnInit(): void {void this.run(async()=>{const profiles=await this.api.governanceProfiles();if(!this.alive)return;this.profiles=profiles;this.selected=profiles[0]?.id||'';if(this.selected)await this.load();});}
  ngOnDestroy(): void {this.alive=false;this.view=null;this.rules={};this.history=[];this.reason='';}
  async select(): Promise<void> {await this.run(()=>this.load());}
  async reload(): Promise<void> {await this.run(()=>this.load());}
  private async load(): Promise<void> {
    const id=this.selected;this.view=null;this.rules={};this.history=[];this.reason='';this.historical=null;
    const [view,history]=await Promise.all([this.api.governanceCurrent(id),this.api.governanceHistory(id)]);
    if(!this.alive || id!==this.selected)return;
    this.setView(view);this.history=history;this.hasMore=history.length===50;
  }
  private setView(view:GovernanceView):void {
    if(view.state!=='DRAFT_NOT_PUBLISHABLE'||view.profile.id!==this.selected||!validRules(view.profile,view.current.rules))throw new Error('Invalid draft');
    this.view=view;this.rules=structuredClone(view.current.rules);this.reason='';this.historical=null;
  }
  inspect(draft:GovernanceDraft):void {if(!this.busy&&this.history.includes(draft)){this.historical=draft;this.rules=structuredClone(draft.rules);this.reason='';}}
  back():void {if(this.view&&!this.busy)this.setView(this.view);}
  async more():Promise<void> {if(!this.history.length)return;await this.run(async()=>{const page=await this.api.governanceHistory(this.selected,this.history[this.history.length-1].version);if(this.alive){this.history=[...this.history,...page];this.hasMore=page.length===50;}});}
  async save():Promise<void> {
    if(!this.canSave||!this.view||!window.confirm('¿Guardar una nueva versión de BORRADOR? No se aplicará a emisión ni verificación.'))return;
    const id=this.selected,data={expectedVersion:this.view.current.version,rules:structuredClone(this.rules),reason:this.reason.trim()};
    await this.run(async()=>{const view=await this.api.governanceSave(id,data);if(!this.alive)return;this.setView(view);this.info='Borrador guardado. No publicado.';const history=await this.api.governanceHistory(id);if(this.alive){this.history=history;this.hasMore=history.length===50;}});
  }
  private async run(fn:()=>Promise<void>):Promise<void> {if(this.busy||!this.alive)return;this.busy=true;this.error='';this.info='';try{await fn();}catch(e){if(this.alive){this.error=e instanceof HttpErrorResponse&&e.status===409?'Otra versión fue guardada. Actualiza antes de volver a editar.':e instanceof HttpErrorResponse&&e.status===403?'No autorizado para gobernanza.':'No se pudo completar la operación. Actualiza para conciliar antes de reintentar.';}}finally{if(this.alive)this.busy=false;}}
}
