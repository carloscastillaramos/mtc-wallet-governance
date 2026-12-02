export type Presence = 'UNDECIDED' | 'REQUIRED' | 'OPTIONAL' | 'EXCLUDED';
export type Disclosure = 'UNDECIDED' | 'REQUIRED_IN_REQUEST' | 'OPTIONAL_IN_REQUEST' | 'NOT_ALLOWED';
export interface Rule {presence: Presence; disclosure: Disclosure;}
export interface GovernanceField {id: string; minimumRequired: boolean;}
export interface GovernanceProfile {id: string; label: string; format: string; docType: string | null; fields: GovernanceField[];}
export interface GovernanceDraft {version: number; rules: Record<string,Rule>; reason: string | null; createdBy: string | null; createdAt: string | null;}
export interface GovernanceView {profile: GovernanceProfile; state: 'DRAFT_NOT_PUBLISHABLE'; current: GovernanceDraft;}
export interface GovernanceSave {expectedVersion: number; rules: Record<string,Rule>; reason: string;}
export function validRules(profile: GovernanceProfile,rules: Record<string,Rule>): boolean {
  return Object.keys(rules).length === profile.fields.length && profile.fields.every(f => {
    const r=rules[f.id];
    return !!r && ['UNDECIDED','REQUIRED','OPTIONAL','EXCLUDED'].includes(r.presence) && ['UNDECIDED','REQUIRED_IN_REQUEST','OPTIONAL_IN_REQUEST','NOT_ALLOWED'].includes(r.disclosure)
      && (!f.minimumRequired || r.presence==='REQUIRED') && (r.presence!=='EXCLUDED' || ['UNDECIDED','NOT_ALLOWED'].includes(r.disclosure))
      && (r.disclosure!=='REQUIRED_IN_REQUEST' || r.presence==='REQUIRED');
  });
}
