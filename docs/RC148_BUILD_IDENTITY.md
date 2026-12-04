# RC148 — Identidad de Gobernanza

## Contrato de build institucional

Sustituir el paso de compilación del pipeline por una única invocación desde la raíz del checkout limpio. No ejecutar el wrapper como paso separado ni proporcionar revisión vía variable de despliegue.

```bash
python3 tools/mtc_build.py --release RC148 \
  --expected-revision "$APPROVED_COMMIT" \
  --artifact "dist/mtc-wallet-governance/browser" -- npm run build
```

APPROVED_COMMIT debe proceder del manifiesto aprobado (SHA completo). Ajustar la ruta de artefacto al nombre real; debe ser una salida nueva dentro del checkout. No publicar si el wrapper falla. El wrapper incorpora identidad, ejecuta el build y verifica el artefacto. Los builds sin wrapper no constituyen entregas institucionales. Mantener configuración de firma, dependencias y parámetros aprobados; el APK requiere apksigner en PATH. La verificación de firma no identifica por sí sola al firmante institucional: cotejar certificado aprobado en CI. Para imágenes, registrar digest y extraer el JAR/árbol del contenedor para comprobar correspondencia. No usar tags como prueba.

En el contenedor del portal, ejecutar tools/mtc_log_start.sh con el archivo properties servido y el comando del servidor web. La integración con la imagen real debe confirmarse con Infraestructura.
