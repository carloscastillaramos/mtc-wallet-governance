# RC66 · Portal 0.5.0 — Acceso local

## Operación

Con la consola v1.7.2 o posterior, seleccionar Iniciar todo. El supervisor prepara los actores sintéticos existentes y reutiliza la entidad `LABQA_00000000000000008666`, sin borrar registros anteriores. Cuando el panel muestre Portal y login escuchando, abrir Credenciales LAB y Abrir portal. La ventana interna Credenciales LAB muestra los cuatro usuarios `registrador`, `aprobador`, `ambos`, `super-admin` y sus contraseñas aleatorias de la sesión actual, con botones para copiar usuario y clave. Las contraseñas no se escriben en archivos ni logs. Introducirlas en https://localhost:4200; no hay selector JWT. Las claves cambian al reiniciar el laboratorio. Las copias JWT de RC65.2 se conservan para diagnóstico y caducan en 300 s.

El servidor local de autorización está ligado a 127.0.0.1:18097 y el proxy Angular LAB mantiene HTTPS en localhost:4200. Valida origen y Host exactos, rechaza otros métodos de login, limita intentos, intercambia código de un uso (45 s) con PKCE S256 y entrega JWT RS256 mediante el emisor LAB existente. `/me` de Provider valida el actor antes de entregar un token. El refresh opaco rota, permanece en memoria, y no permite extender la sesión más allá de una hora (renovación denegada si restan menos de 300 s). La UI renueva al aproximarse la expiración. Logout elimina datos del navegador y el refresh en servidor; los JWT ya emitidos no tienen invalidación instantánea y caducan en hasta 300 s. Recargar la página exige iniciar sesión de nuevo. No confundir este puente local con una implementación OIDC interoperable (no discovery, ID token ni redirect OIDC propios). PRD conserva Cognito Authorization Code + PKCE, sin rutas del puente local, sin contraseñas LAB y sin cambios al runtime config institucional. No se implementa SSO de Cognito en LAB.

Si la consola detecta un conflicto con los cuatro roles sintéticos existentes, no se sobreescriben automáticamente. Restaurar sus asignaciones originales mediante el portal antes de cerrar la sesión de pruebas; no modificar los cuatro usuarios base para pruebas destructivas.

## Validación funcional

1. Acceso sin sesión: no muestra datos; contraseña incorrecta rechazada; acceso correcto de los cuatro usuarios muestra roles de Provider.
2. Registrador: elegir la entidad LAB por defecto, alta individual con DNI sintético de ocho dígitos, verificar PENDING y que aún no exista autorización activa. Cerrar sesión.
3. Aprobador: aprobar la solicitud, comprobar autorización activa. Probar rechazo de una segunda solicitud, con motivo, sin aplicar cambios. Comprobar que no muestra alta individual.
4. Usuario ambos: registrar una solicitud propia y aprobarla, conservando trazabilidad y roles acumulables.
5. Super-admin: comprobar menú Operadores, crear un operador sintético nuevo para comprobar roles sin modificar los cuatro actores base. Comprobar que revocación global no está disponible a registrador/aprobador sin SUPER_ADMIN.
6. Excel: descargar plantilla, completar filas de texto válidas, cargar y verificar lote pendiente; aprobar desde aprobador; comprobar duplicados y rechazo de archivo inválido. No usar DNI reales.
7. Mantener sesión más de 5 min: JWT debe renovarse sin carga manual. Logout debe volver al login y limpiar listas; sesión cerrada no debe recuperar información anterior.
8. Vinculación/revocación de instalación requieren una instalación sintética acreditada controlada; no inventar UUID ni utilizar datos reales. Pendiente hasta preparar fixture móvil.

Pruebas ejecutadas en el entorno de desarrollo: compilaciones PRD/LAB, TypeScript de pruebas, HTTP real mediante proxy Angular HTTPS con Provider simulado y JWT firmado con clave de prueba. La navegación Chromium fue bloqueada por política del entorno; Jasmine y E2E contra Provider real se ejecutarán en Ubuntu.
