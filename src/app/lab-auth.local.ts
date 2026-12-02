/** Same-origin, local-only OAuth-style authorization code with S256 PKCE. */
export interface LabGrant {access_token: string; refresh_token: string; token_type: string; expires_in: number; entity_code: string;}
const origin = 'https://localhost:4200';
function b64(bytes: Uint8Array): string {return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
async function post<T>(action: string, data: object): Promise<T> {
  if (location.origin !== origin) throw new Error('Origen LAB no autorizado');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const r = await fetch('/__mtc_lab_auth/'+action, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal});
    if (!r.ok) throw new Error('Acceso LAB rechazado');
    return await r.json() as T;
  } finally {clearTimeout(timer);}
}
export async function signIn(username: string, password: string): Promise<LabGrant> {
  const verifier = b64(crypto.getRandomValues(new Uint8Array(32)));
  const proof = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const {code} = await post<{code:string}>('authorize',{username,password,code_challenge:proof});
  if (!/^[A-Za-z0-9_-]{43}$/.test(code)) throw new Error('Código LAB inválido');
  return post<LabGrant>('token',{code,code_verifier:verifier});
}
export function renew(handle: string): Promise<LabGrant> {return post<LabGrant>('refresh',{refresh_token:handle});}
export async function signOut(handle: string): Promise<void> {await post('logout',{refresh_token:handle});}
