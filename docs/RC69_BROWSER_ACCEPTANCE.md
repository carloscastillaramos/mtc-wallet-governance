# RC69 — Aceptación dirigida desde navegador

Base: rc68.2. Se utiliza el portal real de localhost 4200, login LAB y Provider real de la sesión retenida. La suite no usa JWT manuales, no imprime claves, no captura pantallas ni traces. Lee credenciales sintéticas mediante el canal IPC de la GUI. Sólo se acepta la entidad reutilizable `LABQA_00000000000000008666`. No aprueba solicitudes previas: toma los UUID de las respuestas de sus propias altas y lotes. Los registros sintéticos creados se conservan para auditoría, con códigos RC69 únicos. No hay borrado automático ni datos reales.

## Requisitos
Python 3 con Playwright y Chrome/Chromium instalado. La suite usa el navegador instalado, no descarga navegadores. Si Playwright no está disponible, el resultado es BLOCKED, no PASS. En Ubuntu, instalar en un entorno virtual desde el registro autorizado si hace falta, por ejemplo `python3 -m venv ~/.venvs/mtc-portal-e2e` y `~/.venvs/mtc-portal-e2e/bin/python -m pip install playwright`. Lanzar GUI con `MTC_LAB_PLAYWRIGHT_PYTHON="$HOME/.venvs/mtc-portal-e2e/bin/python" bash scripts/mtc.sh gui` o usar un Python que ya tenga Playwright. No se necesitan AWS, Cognito ni RENIEC.

## Ejecución
GUI > Validaciones > E2E del portal, con laboratorio activo y rc69 aplicado. Alternativa: `bash scripts/mtc.sh lab-browser-e2e I_APPROVE_SYNTHETIC_PORTAL_E2E_ONLY`.

Los controles implementados son: contraseña incorrecta; login y roles de registrador, aprobador, ambos, super-admin; cierre de sesión; alta pendiente sin permiso de aprobar del registrador; aprobación y presencia del permiso activo; rechazo sin alta efectiva; descarga de plantilla y carga de dos filas de texto; aprobación de lote y presencia de ambas altas activas. Se usan interacciones reales y se comprueban respuestas HTTP. La excepción de confianza del certificado autofirmado se limita al contexto desechable del navegador de pruebas, con rutas de aplicación limitadas al origen local; no se modifica la confianza del navegador habitual. No se habilitan trazas de Playwright ni se imprimen excepciones que puedan incluir credenciales.

Resultado requerido: `PORTAL_DIRECTED_BROWSER_ACCEPTANCE_PASS`. Si falla, la GUI muestra caso y tipo de error sin información sensible. Pendientes: renovar automáticamente una sesión real tras 240 s, alta/edición de operadores, vinculación y revocación de instalaciones, revocación desde la app, importaciones negativas y duplicados; no se consideran acreditados por esta suite.

Los únicos cambios del template son atributos `data-request-id` y `data-batch-id` para localizar los registros exactos. No se modifica lógica de seguridad ni el login de producción.
