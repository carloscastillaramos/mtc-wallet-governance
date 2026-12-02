import {PortalSessionStorage, labExpiry} from './session-storage';

describe('Almacenamiento de sesión del portal', () => {
  it('persiste correlación PKCE pero no access, refresh ni ID token', () => {
    const s = new PortalSessionStorage();
    try {
      for (const key of ['access_token','refresh_token','id_token','id_token_claims_obj']) {
        s.setItem(key, 'synthetic');
        expect(s.getItem(key)).toBe('synthetic');
        expect(new PortalSessionStorage().getItem(key)).toBeNull();
        expect(sessionStorage.getItem('mtc.portal.redirect.' + key)).toBeNull();
      }
      s.setItem('PKCE_verifier','synthetic');
      expect(new PortalSessionStorage().getItem('PKCE_verifier')).toBe('synthetic');
    } finally {s.clear();}
    expect(s.getItem('PKCE_verifier')).toBeNull();
    expect(s.getItem('access_token')).toBeNull();
  });
  it('limita la vida LAB y rechaza issuer/scope inválidos', () => {
    const now = 1800000000000;
    const c = {iss:'http://127.0.0.1:18090',client_id:'mtc-lab-portal',token_use:'access',scope:'mtc-wallet-provider/wallet.portal',aud:['mtc-lab-admin'],exp:now/1000+300};
    const token = (p: object) => 'e30.' + btoa(JSON.stringify(p)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_') + '.abc';
    expect(labExpiry(token(c),now)).toBe(now+300000);
    for (const change of [{exp:now/1000},{exp:now/1000+301},{iss:'https://other.invalid'},{scope:'other'}]) {
      expect(() => labExpiry(token({...c,...change}),now)).toThrow();
    }
  });
});
