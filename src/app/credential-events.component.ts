import {CommonModule} from '@angular/common';
import {Component,OnDestroy,inject} from '@angular/core';
import {PortalApi,CredentialEventAudit} from './portal-api';
@Component({selector:'mtc-credential-events',standalone:true,imports:[CommonModule],templateUrl:'./credential-events.component.html'})
export class CredentialEventsComponent implements OnDestroy {
  private api=inject(PortalApi);private alive=true;
  rows:CredentialEventAudit[]=[];page=0;hasMore=false;busy=false;error='';loaded=false;
  ngOnDestroy():void {this.alive=false;this.rows=[];}
  async load(page:number):Promise<void>{
    if(this.busy||!this.alive||page<0||page>200)return;
    this.busy=true;this.error='';this.rows=[];this.loaded=false;this.hasMore=false;
    try{const result=await this.api.credentialEvents(page);if(!this.alive)return;
      if(!Array.isArray(result.items)||result.items.length>50||typeof result.hasMore!=='boolean')throw new Error('Invalid audit page');
      this.rows=result.items;this.page=page;this.hasMore=result.hasMore;this.loaded=true;
    }catch{if(this.alive)this.error='No se pudo consultar la auditoría. Verifique la habilitación institucional o reintente la consulta.';}
    finally{if(this.alive)this.busy=false;}
  }
}
