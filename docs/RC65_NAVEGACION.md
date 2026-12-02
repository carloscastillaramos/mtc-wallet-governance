# RC65 — Organización del portal de verificadores (v0.4.1)

Se aplica sobre RC64 / portal 0.4.0. No cambia API, autenticación, configuración LAB/PRD, persistencia, roles ni autorización del backend. No requiere migraciones ni nuevas dependencias.

## Navegación

- Inicio: indicadores y accesos a módulos habilitados por rol; no contiene formularios ni tablas operativas.
- Solicitudes: pendientes por defecto, filtros por estado y entidad (incluidas globales), 15 filas por página y navegación del historial. Los filtros y la paginación operan sobre los registros devueltos por la API existente; no son paginación de servidor.
- Verificadores: padrón de la entidad de trabajo y solicitud de revocación de permisos.
- Alta individual: formulario independiente para registrador / superadministrador.
- Importación Excel: formulario y bandeja de lotes, con controles existentes de registro y aprobación.
- Dispositivos: vinculación, revocación institucional y, para SUPER_ADMIN, revocación global.
- Operadores MTC: administración exclusiva del SUPER_ADMIN.

La navegación es de vista interna, sin rutas nuevas. No existe la vista Todos. El cierre de sesión permanece disponible en la barra lateral. Al cambiar de entidad se limpian los borradores de alta/vinculación/revocación institucional. Las solicitudes se mantienen transversales, con filtros propios. Los permisos efectivos siguen siendo de Provider; ocultar módulos no sustituye la autorización backend.

## Aceptación

Desde `mtc-portal-verificadores`: `npm test`, `npm run build` y `npm run build:lab`. Se añadieron cuatro casos Jasmine de navegación, restricciones visuales, paginación/filtros y cambio de contexto. Se comprobaron compilaciones LAB y PRD y compilación TypeScript de tests; el navegador Karma del entorno de empaquetado no completó la conexión. Se esperan 25 casos Jasmine en Ubuntu.

Con el laboratorio activo, Angular dev server debe recargar los cambios del código; si no lo hace, detener mediante el menú del orquestador e iniciar nuevamente. Abrir Inicio, Solicitudes, Verificadores, Alta individual, Importación, Dispositivos y Operadores con el actor correspondiente. Verificar que no se renderizan simultáneamente módulos no seleccionados, que los filtros no ocultan definitivamente el historial, que se mantienen confirmaciones y permisos, y que Cerrar sesión elimina datos y borradores. No usar DNI reales. No repetir las validaciones backend ya aceptadas por este cambio de presentación.
