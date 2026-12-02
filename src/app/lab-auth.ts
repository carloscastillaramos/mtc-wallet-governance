/** Production stub. The LAB implementation is included only by the LAB build. */
export interface LabGrant {access_token: string; refresh_token: string; token_type: string; expires_in: number; entity_code: string;}
export async function signIn(_username: string, _password: string): Promise<LabGrant> {throw new Error('LAB no disponible');}
export async function renew(_handle: string): Promise<LabGrant> {throw new Error('LAB no disponible');}
export async function signOut(_handle: string): Promise<void> {}
