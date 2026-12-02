/** Presentation-only labels. Unrecognized technical values remain explicit. */
const labels: Readonly<Record<string,string>> = Object.freeze({
  ANDROID_LAB: 'Android LAB', LAB_FIXTURE: 'Fixture LAB', INSTITUTIONAL: 'Institucional',
  LAB_REGISTERED: 'Registrado LAB', ACTIVE: 'Activo', REVOKED: 'Revocado',
  SYNTHETIC_BOUND: 'Identidad sintética vinculada', NOT_ACCREDITED: 'No acreditado', BLOCKED: 'Bloqueado',
  SYNTHETIC_LAB_ONLY: 'Evidencia sintética LAB',
  PENDING: 'Pendiente', APPROVED: 'Aprobada', REJECTED: 'Rechazada',
  INSTALLATION_LINK: 'Vinculación institucional', INSTALLATION_UNLINK: 'Revocación de vínculo',
  INSTALLATION_REVOKE: 'Revocación de instalación',
});
export function deviceLabel(value: string): string {
  return Object.prototype.hasOwnProperty.call(labels,value) ? labels[value] : value;
}
export function accreditationLabel(value: string): string {
  return value === 'ACTIVE' ? 'Acreditación vigente' : deviceLabel(value);
}
export function relatedRequests<T extends {action:string; resourceId:string|null; appliedResourceId:string|null}>(id:string, rows:readonly T[]): T[] {
  return rows.filter(r => (r.action === 'INSTALLATION_REVOKE' && r.resourceId === id) ||
    (['INSTALLATION_LINK','INSTALLATION_UNLINK','INSTALLATION_REVOKE'].includes(r.action) && r.appliedResourceId === id));
}
