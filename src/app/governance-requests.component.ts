import {CommonModule} from '@angular/common';
import {Component,OnInit,OnDestroy,inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {PortalApi,Entity,Operator} from './portal-api';
import {VARIANTS,Variant,Policy} from './governance-request-model';
import {GovernanceView} from './governance-model';
@Component({selector:'mtc-governance-requests',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./governance-requests.component.html'})
export class GovernanceRequestsComponent implements OnInit,OnDestroy {
 private api=inject(PortalApi);private alive=true; variants=VARIANTS;variant:Variant='SD_A';entityId='';purpose='CONTROL_VIAL';reason='';decisionReason='';entities:Entity[]=[];policies:Policy[]=[];view:GovernanceView|null=null;selected:Record<string,boolean>={};optionalConsent:Record<string,boolean>={};inspected:Policy|null=null;simulation:string[]|null=null;metrics:Record<string,number|string>={};actor:Operator|null=null;busy=false;error='';
 ngOnInit(){void this.refresh();} ngOnDestroy(){this.alive=false;}
 private async run(fn:()=>Promise<void>){if(this.busy||!this.alive)return;this.busy=true;this.error='';try{await fn();}catch{if(this.alive)this.error='Operación no completada. Recargue y revise permisos, versión y estado.';}finally{if(this.alive)this.busy=false;}}
 private async load(){const [entities,policies,metrics,actor]=await Promise.all([this.api.policyEntities(),this.api.policies(),this.api.governanceMetrics(),this.api.me()]);if(!this.alive)return;this.entities=entities;this.policies=policies;this.metrics=metrics;this.actor=actor;if(!entities.some(e=>e.id===this.entityId))this.entityId=entities[0]?.id||'';this.inspected=null;this.simulation=null;await this.loadDraft();}
 async refresh(){await this.run(()=>this.load());}
 private async loadDraft(){this.view=null;this.selected={};const profile=VARIANTS.find(v=>v.id===this.variant)?.profile;if(!profile)return;const v=await this.api.governanceCurrent(profile);if(this.alive&&v.profile.id===profile)this.view=v;}
 async change(){await this.run(()=>this.loadDraft());}
 get required(){return Object.entries(this.view?.current.rules||{}).filter(([_,r])=>r.presence==='REQUIRED'&&r.disclosure==='REQUIRED_IN_REQUEST').map(([k])=>k);}
 get optional(){return Object.entries(this.view?.current.rules||{}).filter(([_,r])=>['REQUIRED','OPTIONAL'].includes(r.presence)&&r.disclosure==='OPTIONAL_IN_REQUEST').map(([k])=>k);}
 get canSubmit(){return !!this.view&&this.view.current.version>0&&!!this.entityId&&this.reason.trim().length>=10&&this.reason.trim().length<=300&&(this.required.length>0||this.optional.some(k=>this.selected[k]))&&!this.busy;}
 async submit(){if(!this.canSubmit||!this.view||!window.confirm('¿Enviar propuesta a revisión, sin publicación?'))return;const data={entityId:this.entityId,variant:this.variant,purpose:this.purpose,draftVersion:this.view.current.version,fields:{required:this.required,optional:this.optional.filter(k=>this.selected[k])},reason:this.reason.trim()};await this.run(async()=>{await this.api.policySubmit(data);if(this.alive){this.reason='';await this.load();}});}
 inspect(p:Policy){if(this.busy)return;this.inspected=p;this.optionalConsent={};this.simulation=null;this.decisionReason='';}
 get canReview(){return !!this.inspected&&this.inspected.state==='PENDING_REVIEW'&&!!this.actor?.roles.includes('SUPER_ADMIN')&&this.actor.id!==this.inspected.createdBy&&!this.busy&&this.decisionReason.trim().length>=10&&this.decisionReason.trim().length<=300;}
 async review(decision:string){if(!this.canReview||!this.inspected||!window.confirm('¿Registrar decisión administrativa sin activar la política?'))return;const id=this.inspected.id;await this.run(async()=>{await this.api.policyReview(id,decision,this.decisionReason.trim());if(this.alive)await this.load();});}
 async simulate(){if(!this.inspected)return;const p=this.inspected;await this.run(async()=>{const r=await this.api.policySimulate(p.id,p.fields.optional.filter(k=>this.optionalConsent[k]));if(this.alive&&r.state==='SIMULATION_ONLY')this.simulation=r.attributes;});}
}
