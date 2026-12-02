import {HttpRequest, HttpResponse} from '@angular/common/http';
import {firstValueFrom, of} from 'rxjs';
import {portalTransport} from './portal-transport';

describe('Transporte del portal', () => {
  const next = jasmine.createSpy('next').and.returnValue(of(new HttpResponse({body:null})));
  it('envía JSON sin cookies, sin seguir redirecciones ni cache', async () => {
    const spy = spyOn(window,'fetch').and.resolveTo(new Response('{"id":"test"}', {status:201}));
    const req = new HttpRequest('POST','/api/v1/mtc/portal/requests/test',{reason:'test'});
    const result = await firstValueFrom(portalTransport(req,next));
    expect(result instanceof HttpResponse).toBeTrue();
    expect(spy.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({credentials:'omit',cache:'no-store',redirect:'error',body:'{"reason":"test"}'}));
  });
  it('no transforma un fallo de transporte en éxito', async () => {
    spyOn(window,'fetch').and.rejectWith(new TypeError('redirect'));
    await expectAsync(firstValueFrom(portalTransport(new HttpRequest('GET','/api/v1/mtc/portal/me'),next))).toBeRejected();
  });
  it('delega OIDC a HttpClient normal', async () => {
    const req = new HttpRequest('GET','https://auth.example.invalid/.well-known/openid-configuration');
    await firstValueFrom(portalTransport(req,next));
    expect(next).toHaveBeenCalledWith(req);
  });
});
