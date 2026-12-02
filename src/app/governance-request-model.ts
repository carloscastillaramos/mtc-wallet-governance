export type Variant = 'SD_A'|'SD_B'|'SD_E'|'MDL_A'|'MDL_B'|'MDOC_E';
export const VARIANTS: ReadonlyArray<{id:Variant;profile:string;label:string}> = [
{id:'SD_A',profile:'MTCDrivingLicenseACredential_SD_JWT',label:'A · SD-JWT'}, {id:'SD_B',profile:'MTCDrivingLicenseBCredential_SD_JWT',label:'B · SD-JWT'}, {id:'SD_E',profile:'MTCDrivingLicenseECredential_SD_JWT',label:'Especial · SD-JWT'}, {id:'MDL_A',profile:'MTC_MDL_AB',label:'A · mDL'}, {id:'MDL_B',profile:'MTC_MDL_AB',label:'B · mDL'}, {id:'MDOC_E',profile:'MTC_SPECIAL_AUTH_MDOC',label:'Especial · mDOC'}];
export interface Fields {required:string[];optional:string[];}
export interface Proposal {entityId:string;variant:Variant;purpose:string;draftVersion:number;fields:Fields;reason:string;}
export interface Policy extends Proposal {id:string;createdBy:string;createdAt:string;state:string;decidedBy:string|null;decisionReason:string|null;decidedAt:string|null;}
