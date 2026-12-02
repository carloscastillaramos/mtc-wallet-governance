import {HttpErrorResponse, HttpEvent, HttpHeaders, HttpInterceptorFn, HttpResponse} from '@angular/common/http';
import {Observable} from 'rxjs';

/** Portal API only: never follow redirects carrying authorization. OIDC stays with its library. */
export const portalTransport: HttpInterceptorFn = (req, next) => {
  const url = new URL(req.url, location.origin);
  if (!url.pathname.startsWith('/api/v1/mtc/portal/')) return next(req);
  return new Observable<HttpEvent<unknown>>(observer => {
    const controller = new AbortController();
    const headers = new Headers();
    for (const name of req.headers.keys()) for (const value of req.headers.getAll(name) ?? []) headers.append(name, value);
    const type = req.detectContentTypeHeader();
    if (type && !headers.has('Content-Type')) headers.set('Content-Type', type);
    const body = req.serializeBody();
    void (async () => {
      try {
        const response = await fetch(req.urlWithParams, {method:req.method,headers,body,
          credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal});
        if (!response.ok) { observer.error(new HttpErrorResponse({status:response.status,statusText:response.statusText,url:req.url})); return; }
        const value = response.status === 204 ? null : await response.json();
        let resultHeaders = new HttpHeaders();
        response.headers.forEach((v,k) => {resultHeaders = resultHeaders.append(k,v);});
        observer.next(new HttpResponse({body:value,headers:resultHeaders,status:response.status,statusText:response.statusText,url:req.url}));
        observer.complete();
      } catch { if (!controller.signal.aborted) observer.error(new HttpErrorResponse({status:0,statusText:'Transport rejected',url:req.url})); }
    })();
    return () => controller.abort();
  });
};
