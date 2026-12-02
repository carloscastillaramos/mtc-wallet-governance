# RC63 — Aceptación dirigida del portal oficial

## Aplicación

Partir de rc62 ya aplicado. Descomprimir rc63 en la raíz real del repositorio; no reemplazar `public/mtc-runtime-config.json` institucional (se conserva el existente). No instalar las dependencias del portal duplicado. Conservar `mcs-wallet-portal` fuera del repositorio como respaldo hasta confirmar la aceptación; no borrarlo automáticamente. No se requieren migraciones ni nuevos servicios.

En `mtc-portal-verificadores`, utilizar `node_modules` existentes. Solo si faltan, `npm ci --offline --no-audit --no-fund`; si faltan paquetes en caché, obtenerlos del registro autorizado. `npm test` requiere Chrome/Chromium; establecer CHROME_BIN a su binario si es necesario. Ejecutar `npm run build` y `npm run build:lab`. La compilación de producción no acepta importar JWT LAB; el modo LAB solo funciona en `https://localhost:4200`, con proxy de rutas `/api/v1/mtc/portal/**` al Provider aislado a través del relay local. No usar tokens reales, cuentas institucionales ni DNI reales en LAB. La validación de claims en el navegador solo limita su vida, no sustituye la firma ni RBAC de Provider.

## Aceptación contra Provider real de laboratorio

1. Terminar primero `--revocation-validate` de rc62, y guardar el diagnóstico. No ejecutar a la vez que una sesión retenida.
2. Terminal 1, raíz: `bash scripts/mtc_lab_v070.sh --services-start I_APPROVE_ISOLATED_MTC_LAB_ONLY`. Esperar `FOREGROUND_SESSION_ACTIVE_CTRL_C_OR_SERVICES_STOP_FROM_ANOTHER_TERMINAL`.
3. Terminal 2, raíz: `sudo -v` y `python3 scripts/mtc_lab_portal_v0862.py I_APPROVE_SYNTHETIC_PORTAL_BROWSER_ONLY`. Anotar código de entidad sintética; no compartir tokens. Los archivos se encuentran en `scripts/.e2e-reports/mtc-lab-v070/tokens/` y expiran a los 300 s. Para renovar un actor sin crear otra entidad, ejecutar `python3 scripts/mtc_lab_fixtures_v080.py I_APPROVE_SYNTHETIC_MTC_TOKEN_ONLY registrador` (sustituir por `aprobador`, `ambos` o `super-admin` según corresponda).
4. Terminal 3: `bash scripts/mtc.sh start mtc-portal-verificadores`. Abrir https://localhost:4200 (certificado local de desarrollo). Seleccionar el JWT del actor sintético desde el selector LAB; comprobar que `/me` devuelve sus roles reales. Seleccionar la entidad LABQA mostrada por el script.
5. Registrar alta de un verificador ficticio; comprobar `PENDING` y que no aparece como permiso activo. Con aprobador, aprobar; verificar persistencia y trazabilidad. Con ambos roles, comprobar que se puede registrar y aprobar según política MTC. Con registrador no aparecen decisiones de aprobación. Con aprobador sin SUPER_ADMIN no se aprueba revocación global. Con SUPER_ADMIN se comprueba administración de operadores y el acceso a solicitudes globales. Verificar rechazo sin cambios, y que los formularios y datos se limpian al cerrar sesión. Comprobar expiración del token y nuevo inicio. XLSX solo con datos sintéticos, según encabezados del README.
6. Detener portal y laboratorio mediante Ctrl+C en sus terminales. Comprobar limpieza del laboratorio. No compartir JWT ni logs sin sanitizar.

## Evidencia y límites

El ZIP original del portal incluía dependencias, utilizadas en el contenedor para compilar producción y LAB. TypeScript de los specs compila. Karma/Chromium en el contenedor no completó ejecución: los casos Jasmine deben ejecutarse en Ubuntu. No se ha validado aún el flujo real de navegador con Provider, ni Cognito, ni Android. La aceptación de rc62 de Wallet/Verify sigue pendiente. El logout es local, no revoca el SSO institucional. No se actualizó la versión mayor de Angular ni se ejecutó auditoría npm en línea. No compartir ni publicar builds LAB.
