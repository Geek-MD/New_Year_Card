# Validación de esta versión

- `npm test`: 10 pruebas correctas. Selección por coordenadas, rechazo de ubicaciones fuera de cobertura, cabeceras y dimensiones WebP, peso y créditos de todas las fotos, fechas de Año Nuevo, idiomas, configuración y reloj real de la vista previa.
- `npm run check`: JavaScript sintácticamente válido.
- `npm run lint`, `ruff check .` y `yamllint .github/workflows .yamllint.yaml`: comprobaciones de JavaScript, Python y YAML de los workflows.
- `.venv/bin/python -m unittest discover -s test -p 'test_*.py'`: 17 pruebas correctas. Incluyen conversión y límites de imagen, licencias, selección de material NASA/ISS, rechazo de créditos de terceros y desambiguación de ciudades, estados, provincias y ríos. Dos comprueban los archivos y el ZIP que instala Marketplace. Siete cubren el servicio experimental de búsqueda HTML anterior.
- `test/browser.html`: 39 comprobaciones correctas con `hass` simulado. Incluyen carga real de las fotos locales de Nueva York y Santiago, cambio de ubicación, ausencia de cobertura, traducciones, transición de medianoche, fuegos artificiales, limpieza, errores y tamaños estrechos.
- La vista previa de Santiago confirmó una foto WebP cargada desde el propio servidor local y el mensaje distribuido en tres bloques. Usa reloj real; la zona horaria y el idioma de la demo proceden del navegador.
- El empaquetador verifica cada WebP con Pillow, sus dimensiones (mínimo 1200 × 675), peso (máximo 155 KiB), identificadores únicos, fuentes y condiciones de uso. Deduplica contenido idéntico y verifica la integridad del ZIP.
- Se revisaron visualmente las hojas de miniaturas y se documentaron descartes en `catalog-rejections.json`. Las categorías de Commons pueden estar mal clasificadas; las menciones de ciudades en títulos NASA pueden referirse a provincias, ríos o paisajes cercanos. Las coincidencias detectadas se corrigieron o excluyeron.

Resultado: 115 ciudades en 56 países y territorios, 105 imágenes únicas y 10 617 750 bytes de fotografías. Incluye 93 registros con vistas orbitales NASA/ISS y 22 con fotografías de Commons; algunos registros comparten una misma imagen. Los radios son aproximaciones metropolitanas, no límites municipales.

`hacs.json` identifica la categoría de tarjeta frontend mediante el módulo `dist/New_Year_Card.js`. El catálogo, los créditos, la licencia y todas las fotos referenciadas se copian junto al módulo. `release/New_Year_Card.zip` conserva esa estructura en la raíz para Marketplace. El workflow `validate.yaml` usa la acción oficial `hacs/action` con `category: plugin`, sin omitir comprobaciones de topics o descripción. `ci.yaml` ejecuta linters, pruebas y comprobación de distribución actualizada. `test/browser.html?distribution` permite comprobar el módulo empaquetado y sus rutas relativas reales.

Los importadores descargaron imágenes reales de Commons y NASA para este catálogo. Commons aplicó límites HTTP 429 y pausas de 600 segundos, que se respetaron. Las cantidades de mantenimiento (hasta 400 ciudades / 40 MB) son presupuestos, no cobertura garantizada. Se conserva la caché para futuras ampliaciones.

No se instaló el recurso en una instancia real de Home Assistant. La verificación usa `hass` simulado y un servidor estático local. Los proveedores opcionales Google/Commons/MapTiler en tiempo de ejecución conservan pruebas simuladas y no están acreditados como disponibles; no intervienen en el proveedor local predeterminado. Google devolvió anteriormente HTML sin URLs originales extraíbles y MapTiler no se probó con una clave de pago.
