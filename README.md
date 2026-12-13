# mtc-wallet-governance 0.7.0 — Portal MTC (candidato RC140)

## Consolidación rc63

Este es el único portal oficial. Conserva Angular 18.2, `angular-oauth2-oidc`, el lockfile, las operaciones y los contratos del portal v0.3.0. Incorpora la modalidad LAB, las pestañas y los indicadores de rc62; la GUI v1.3.0 lo incluye en su catálogo. Consultar [aceptación rc63](docs/RC63_ACEPTACION.md) antes de iniciar. `npm start` es exclusivamente LAB; desde RC66 debe iniciarse mediante la consola v1.5.0 para disponer del login local. Consultar [acceso y aceptación RC66](docs/RC66_LOGIN_LAB.md). `npm run build` genera PRD sin el puente de autenticación LAB. El cierre de sesión local no cierra la sesión SSO de Cognito. Solo correlación PKCE/nonce queda temporalmente en sessionStorage; tokens y claims en memoria. El transporte del API usa HttpClient con interceptor dedicado a la ruta del portal, sin cookies, redirecciones ni caché, con timeout de 15 s. El control de autorización se mantiene en Provider.

## Reglas institucionales ratificadas

Acceso **exclusivo de personal MTC**. Las entidades externas suministran sus padrones o solicitudes al MTC, pero no ingresan al portal. Se conservan entidades como datos del padrón.

- `SUPER_ADMIN`: administración de operadores/roles y todas las operaciones, incluyendo revocación global de instalación.
- `MESA_PARTES_REGISTRADOR`: alta, revocación y vinculación **en estado solicitado**, además de carga XLSX pendiente.
- `MESA_PARTES_APROBADOR`: revisión, aprobación/ejecución y rechazo de solicitudes o lotes.

Los roles son acumulables; una cuenta puede registrar y aprobar su propia solicitud. **Los permisos se consultan en la BD Provider tras validar JWT**, no se confía en roles enviados por Angular. Toda decisión deja trazabilidad. Revocar el permiso institucional de verificador **no** equivale a revocar la Wallet personal.

## Persistencia y transacciones

Se conservaron íntegramente las migraciones existentes V1–V7. En noviembre de 2026 ya se verificaron V1–V7 y 7 pruebas de servicio Java contra PostgreSQL 16 temporal, incluyendo rollback, concurrencia, XLSX y doble control.

Las rutas históricas del portal que aplicaban directamente altas o bajas NO vuelven a habilitarse. El registro solo deja `PENDING`; la aprobación aplica el cambio y registra al decisor en transacción; el rechazo conserva el padrón.

## Autenticación de producción

El portal utiliza Cognito **Authorization Code + PKCE** con `scope=mtc-wallet-provider/wallet.portal`. Provider debe validar firma en JWKS del User Pool, `iss`, caducidad, `token_use=access`, `client_id` autorizado y scope institucional. El permiso funcional proviene exclusivamente de `wp_mtc_operator` y `wp_mtc_operator_role`.

Para el contrato actual, el token de acceso Cognito se restringe mediante `client_id`, que está presente en tokens de acceso Cognito; no se exige un `aud` inventado cuando el token no lo contiene. Los valores concretos de Cognito y las URI HTTPS son parámetros del entorno institucional; nunca deben incorporarse claves privadas al repositorio.

Variables principales de Provider: `WALLET_COGNITO_ENABLED`, `WALLET_COGNITO_ISSUER_URI`, `MTC_PORTAL_ENABLED`, `MTC_PORTAL_COGNITO_CLIENT_IDS`, `MTC_PORTAL_ALLOWED_ORIGINS`, `WALLET_IDENTITY_ENABLED` y los parámetros normales de BD/criptografía. `WALLET_COGNITO_ISSUER_URI` y `OIDC_ISSUER_URI` deben referirse al mismo User Pool. Los flags permanecen **deshabilitados por defecto**.

El archivo `public/mtc-runtime-config.json` del SPA contiene `issuer`, `clientId`, `apiBase` (HTTPS); no contiene secretos. El cliente SPA de Cognito deberá tener los redirects/callbacks de la URL definitiva del portal, no de entidades externas. Cognito publica el discovery/JWKS en el emisor User Pool pero los endpoints OAuth pueden estar en otro dominio. Angular admite esa separación únicamente después de comparar login, token, userinfo y JWKS con los destinos del `authOrigin` y `issuer` configurados, antes de procesar el code flow. El backend solo permite orígenes CORS HTTPS expresamente listados; `ng serve` HTTP local no es una homologación E2E de Cognito.

## Validación local

```bash
# 1. Pruebas unitarias del backend
(cd mcs-wallet-provider && mvn verify -Dgpg.skip=true -Dmaven.javadoc.skip=true)

# 2. Servicio + PostgreSQL temporal + JWT RSA local + MockMvc de seguridad REAL
# El script valida el destino, crea un contenedor PostgreSQL 16 temporal
# y limpia el contenedor incluso si ocurre un fallo.
set -o pipefail
bash mcs-wallet-provider/tools/validate_portal_v7_service_pg_lab.sh \
  2>&1 | tee /tmp/mtc_portal_p11_http_pg.log

# 3. Compilación frontend y pruebas Jasmine/Karma/ChromeHeadless
(cd mtc-wallet-governance && npm run build)
(cd mtc-wallet-governance && npm test)
```

La nueva batería integra las 7 pruebas de servicio existentes y 8 escenarios HTTP de filtro JWT, rol, autorización de origen, habilitación pendiente/aprobación, rutas directas prohibidas y XLSX. Los JWT de laboratorio se firman con una clave RSA generada durante el test y se verifican criptográficamente con `NimbusJwtDecoder`; **no** hay llamadas a Cognito/AWS. La prueba de firma local no representa certificación del JWKS remoto.

Las pruebas Angular usan `HttpClientTestingModule`, `TestBed` y servicios simulados; no llaman a Provider ni a Cognito institucional. Requieren dependencias npm y Chrome/Chromium en el equipo ejecutor.

## Estado y limitaciones

Esta entrega añade pruebas HTTP y pruebas Angular, pero su ejecución Maven/Karma completa **debe verificarse en el Ubuntu del desarrollador**. Tras pasar las pruebas locales aún faltará una ronda E2E sobre QA con Cognito real, User Pool/configuración definitiva, HTTPS, RBAC con cambios de roles en caliente y auditoría. El análisis y corrección de vulnerabilidades npm queda como frente de seguridad separado. No habilitar en producción por esta entrega.

## Configuración para Infraestructura — diferencial RC121.1

**RC139 — `mtc-wallet-governance` v0.7.0 (candidato).** El instalador renombra físicamente la carpeta a `mtc-wallet-governance`, cambia el workspace Angular y la salida a `dist/mtc-wallet-governance` (builder application: subcarpeta `browser`), actualiza los scripts activos conocidos, sin copiar dependencias ni crear otro portal. No renombrar manualmente antes de aplicar. Los manifiestos y documentación histórica RC127–138 mantienen sus nombres originales; no ejecutar sus instaladores sobre el árbol RC139. Se conservan hostname, runtime config, OAuth, CORS, rutas y cliente Cognito. Para una futura promoción, actualizar la ruta de checkout/build y publicación estática en CI/CD (configuración externa no disponible), desplegar Provider V13 y portal juntos. No crear nuevos recursos. Gobernanza: políticas por entidad/finalidad candidata, aprobación administrativa por otro SUPER_ADMIN, simulación de nombres de atributos sin datos personales, dashboard Provider-only. No publica ni activa políticas. La integración interservicio y E2E Playwright autenticado están pendientes; la validación de esta RC comprende HTTP MockMvc firmado, PostgreSQL desechable, build Angular y Karma.


**RC138 — `mtc-wallet-governance` v0.6.0 (candidato).** Se cambia el nombre de producto/npm y título de la aplicación, no se mueve aún la carpeta `mtc-portal-verificadores`, ni cambia el nombre interno del proyecto Angular o su directorio `dist/mtc-portal-verificadores` para mantener compatibilidad con la consola LAB y los despliegues existentes. No crear un portal, repositorio, hostname o cliente Cognito adicionales. La futura promoción debe desplegar frontend y Provider V12 juntos. Se conserva la configuración HTTPS, PKCE, CORS y `mtc-runtime-config.json` anterior. Nuevas rutas bajo el prefijo existente `/api/v1/mtc/portal/governance`; rol `GOVERNANCE_ADMIN` asignado explícitamente por SUPER_ADMIN. No hay BD propia; ver V12 y su diccionario en Provider. No publicar perfiles desde esta versión. Los borradores no modifican emisión/validación ni autorizaciones de verificación. No se modifica la referencia RC127 ni se requiere este portal para AWS-01.

Validación RC138: desde raíz `bash scripts/validate_mtc_rc138.sh`. Requiere las dependencias npm ya instaladas y Chrome/Chromium local; no se ejecuta npm install. El build Angular conserva producción y LAB separados. Las pruebas HTTP usan JWT RSA de prueba y PostgreSQL Docker desechable; no prueban Cognito real ni navegador conectado al backend. No cargar información personal en motivos de borrador.

**RC127 — fuera de la primera emisión AWS-01.** No renombrar ni ampliar este portal en este bloque. Mantener roles/contratos existentes; portal de gobernanza se desarrollará después de la verificación móvil definitiva. No agrega recursos, variables, migraciones ni nuevo despliegue.

RC121 no modifica el portal Angular. No requiere esquema, tablas ni columnas propias; las operaciones de persistencia se realizan en Wallet Provider, cuyas migraciones se documentan en su README. No desplegar el portal ni ampliar roles como requisito del primer hito de emisión/descarga. Mantener las variables y políticas ya aprobadas.


## RC140 — configuracion para Infraestructura

Candidato selectivo 0.7.0 sobre Provider RC127 + gobernanza RC138/139. No desplegar hasta aprobacion de promocion. El repositorio y destino Git institucional deben acordarse; no crear repositorios ni publicar por este script. CI: `npm ci` con lockfile (en CI autorizado), `npm run build -- --progress=false`; publicar exclusivamente `dist/mtc-wallet-governance/browser/`, no build:lab ni npm start. Comprobar que `mtc-runtime-config.json` se suministra en runtime con issuer, clientId publico, apiBase y authOrigin institucionales QA (HTTPS; dominio OAuth permitido segun contrato existente). Ningun secreto en SPA. No usar proxy.lab.json, auth LAB, perfiles locales, certificados LAB ni valores de prueba. Revisar CSP, CORS, redirects/callbacks/logout autorizados, HTTPS y acceso exclusivo MTC. No crear nuevos clientes/hostnames si ya existe un recurso aprobado. No se crea BD propia; Provider V12/V13. Conservar interfaz Mesa de Partes. Probar dos operadores distintos, uno autor y otro SUPER_ADMIN revisor; verificar que aprobar no publica. Los agregados Certify/Verify siguen no integrados. La compilacion local no equivale a aceptacion Cognito ni E2E Playwright real.

### Infraestructura — RC149: identidad de artefacto y publicación candidata

Versión declarada en las fuentes: **0.7.0**. Rama candidata propuesta `release/rc149`; no constituye autorización de despliegue. No se incrementa la versión en esta preparación; identificar cada artefacto por SHA de commit y digest, no reutilizar una etiqueta mutable. No existe AWS QA; los apartados históricos se interpretan exclusivamente como antecedentes de laboratorio. Para AWS Producción, `MTC_DEPLOYMENT_PROFILE=PRD` (obligatorio para los servicios Spring y el entrypoint de Gobernanza; no es variable de compilación de Wallet).

Compilar desde el checkout limpio de este componente en CI autorizado. `APPROVED_COMMIT` debe contener el SHA completo del manifiesto aprobado (no se configura como identidad de runtime). La salida debe ser nueva; verificar la ruta efectiva del artefacto y mantener parámetros de firma y dependencias aprobados.

```bash
python3 tools/mtc_build.py --release RC149 \
  --expected-revision "$APPROVED_COMMIT" \
  --artifact "dist/mtc-wallet-governance/browser" -- npm run build
```

Verificar `MTC_BUILD_IDENTITY` cuando corresponda, estado COMMITTED, versión, revisión y digest. No publicar artefactos sin verificación; un PASS de identidad no equivale a salud de dependencias ni aceptación funcional. No crear nuevas etiquetas Git ni ejecutar estos comandos por el solo hecho de publicar una rama candidata.

Conservar `mtc-runtime-config.json` con issuer, clientId público, apiBase y authOrigin del único AWS Producción; no poner secretos en la SPA. Ejecutar `sh tools/mtc_log_start.sh RUTA_REAL/mtc-build-identity.properties COMANDO_SERVIDOR ARGUMENTOS` como entrada del contenedor tras configurar `MTC_DEPLOYMENT_PROFILE=PRD`; adaptar RUTA_REAL y COMANDO_SERVIDOR al Dockerfile/manifiesto real. La integración con la imagen real debe confirmarse antes de desplegar. No usar `build:lab`, proxy LAB ni auth sintética. Sin BD propia ni nuevas variables de runtime de la SPA.

## Infraestructura — auditoría de eventos de credenciales (candidato RC150)

Se incorpora visor de solo lectura dentro de Gobernanza, con paginación (50 registros, hasta 201 páginas), entidad/tipo, referencia opaca de evento, versión, transición, estado actual, resultado, notificaciones/errores/intentos y reconciliación. No modifica estados oficiales ni permite reenviar manualmente eventos. Reutiliza acceso institucional existente y `GET /api/v1/mtc/portal/governance/credential-events?page=0` de Provider; requiere `WALLET_CREDENTIAL_EVENTS_AUDIT_ENABLED=true` y cliente interno autorizado de Certify. No nuevas variables del portal ni cambios de BD. Sin DNI, recordId, tokens ni referencias criptográficas de credencial en respuesta. El hash de evento no es autorización. Verificar rol de Gobernanza, denegación a otros operadores, estados vacíos/errores, paginación, y no mutación con pruebas locales. No desplegar sin autorización.
