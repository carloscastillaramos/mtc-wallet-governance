# RC64 — Aceptación del portal desde navegador

Usar exclusivamente `LAB · iniciar cinco backends + portal` de la consola v1.4.1 o el CLI documentado en `mcs-wallet-provider/docs/laboratorio/RC64.md`. Abrir https://localhost:4200 (certificado local Angular, verificar el origen; no desactivar la validación TLS globalmente). No ejecutar el modo institucional ni usar datos reales. Elegir la entidad LABQA que se imprime al preparar la sesión. Los actores se seleccionan importando los archivos `.jwt` privados desde `~/MTC-LAB-tokens/` (copias privadas de los originales, actualizadas automáticamente desde rc65.2). Renovar y actualizar las copias mediante opción 2 del menú y volver a iniciar sesión si expiran. No compartir tokens, cabeceras HTTP ni capturas que los incluyan.

## Matriz manual inicial (cada fila requiere evidencia propia)

| ID | Actor | Acción | Resultado esperado |
|---|---|---|---|
| P01 | Sin sesión | Abrir portal | No se presentan datos administrativos |
| P02 | registrador | Cargar JWT, seleccionar LABQA | /me correcto; no puede aprobar |
| P03 | registrador | Alta con DNI sintético 00000000, código LAB-RC64, unidad QA, vigencia futura | PENDING; no se activa hasta aprobar |
| P04 | aprobador | Cerrar sesión anterior, importar JWT y aprobar P03 | Solicitud aplicada; verificador activo; autor/aprobador trazables |
| P05 | registrador | Solicitar revocación institucional del permiso activo con motivo QA | PENDING, permiso aún activo |
| P06 | aprobador | Aprobar P05 | Permiso revocado en padrón |
| P07 | ambos | Registrar otra alta sintética (p. ej. 00000001) y aprobar | Operador con ambos roles puede realizar ambas acciones según política MTC |
| P08 | ambos | Registrar solicitud diferente y rechazar con motivo | REJECTED, sin aplicar el cambio |
| P09 | aprobador | Consultar controles de revocación global | No se permite aprobación global ni administración de operadores |
| P10 | super-admin | Consultar operadores | Administración habilitada; no cambiar roles de los cuatro actores base |
| P11 | cualquiera | Cerrar sesión | Se limpian datos, formularios y sesión |
| P12 | cualquiera | Dejar expirar JWT, intentar operación y renovar desde menú | Rechazo tras expirar y nueva sesión funcional |

Validación adicional condicionada a fixture de instalación acreditada: vinculación, revocación de instalación y propagación a Certify. No inventar UUID ni usar instalaciones reales. La importación XLSX se ejecutará con filas sintéticas y formato del README; registrar aparte. La propagación nativa ya tiene evidencia HTTP rc61.2, pero no constituye evidencia desde el navegador. Capturar estado previo/posterior y resultado por ID; no capturar JWT ni datos reales. Detener con opción 4 y confirmar limpieza. Esta matriz no se marca PASS automáticamente.
