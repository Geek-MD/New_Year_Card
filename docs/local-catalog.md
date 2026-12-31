# Catálogo local de ciudades y fotografías

[GeoNames](https://www.geonames.org/about.html) proporciona identificadores, nombres, países y coordenadas descargables bajo Creative Commons Attribution. Las coordenadas de las dos ciudades iniciales se extrajeron de esa base y conservan sus identificadores.

[Natural Earth Populated Places](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/) es otra base de puntos de ciudades y localidades. Sus datos se distribuyen en [dominio público](https://www.naturalearthdata.com/about/terms-of-use/). Ninguna de estas bases incluye una colección de fotografías aéreas licenciadas de cada ciudad.

Las fotos pueden obtenerse de Wikimedia Commons u otras fuentes que permitan distribuirlas con el paquete. Hay que revisar la licencia de cada archivo y conservar autor, origen, licencia y modificaciones. No debe asumirse que un resultado de Google permite redistribución.

## Ampliar la colección

1. Selecciona una foto autorizada, horizontal y de al menos 1200 × 675 píxeles.
2. Redimensiónala sin bajar de 1200 × 675, con un máximo de 1440 píxeles de ancho, y conviértela a WebP. El límite del paquete es 155 KiB por archivo. Guarda el archivo como `assets/cities/nombre-unico.webp`; los nombres admiten letras minúsculas, números y guiones.
3. Añade un registro en `city-catalog.json` con identificador GeoNames, nombre, país, coordenadas, radio aproximado de cobertura, ruta relativa, dimensiones y créditos completos.
4. Añade los créditos a `assets/cities/CREDITS.md` y ejecuta `npm test`.
5. Incluye el archivo y el registro en la próxima versión. Los usuarios no necesitan configurar la ciudad; HA aporta las coordenadas.

Ejemplo de registro:

```json
{
  "geonames_id": 3871336,
  "name": "Santiago",
  "country": "CL",
  "latitude": -33.45694,
  "longitude": -70.64827,
  "radius_km": 35,
  "image": "assets/cities/santiago.webp",
  "width": 1440,
  "height": 956,
  "credit": "Santiago, aérea 1 · LBM1948 · CC BY-SA 4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Santiago,_a%C3%A9rea_1.jpg",
  "license_url": "https://creativecommons.org/licenses/by-sa/4.0/"
}
```

## Tamaño y precisión

La geolocalización se calcula en el navegador con distancia geodésica. Solo se consideran ciudades cuyo radio cubra las coordenadas; entre ellas se elige la más cercana. Esta aproximación puede abarcar varias comunas o municipios metropolitanos. Para identificar límites administrativos con precisión se necesitarían polígonos de cobertura.

La colección usa WebP y conserva los créditos y modificaciones de cada foto. El [informe de cobertura](catalog-coverage.md) y `catalog-stats.json` indican los tamaños y cantidades finales. Los originales no se incluyen en el ZIP. Para una colección mucho mayor pueden distribuirse paquetes regionales.

## Herramientas de mantenimiento

```sh
.venv/bin/python scripts/expand_catalog.py --target 400 --candidates 800 --budget-mb 40
.venv/bin/python scripts/expand_nasa.py
.venv/bin/python scripts/package_catalog.py
```

El importador prioriza capitales y grandes ciudades, consulta categorías aéreas de Commons, comprueba licencias y dimensiones, rechaza coordenadas lejanas cuando están disponibles y guarda metadatos de procedencia. Las consultas se almacenan en `.build/commons` y los límites del proveedor se respetan con `Retry-After` y una cadencia adaptativa.

El complemento NASA consulta su biblioteca oficial, acepta solo registros fotográficos ISS del centro JSC, revisa avisos de derechos y créditos de terceros, y exige coincidencias de ciudad y país/estado en los metadatos. Rechaza homónimos ambiguos y menciones a ríos o provincias. Estas fotografías se etiquetan `provider: NASA/JSC` y `view_type: orbital`, con enlace a las condiciones oficiales. Debe comprobarse visualmente que la ciudad sea el sujeto: una mención en el título no basta para aprobarla. No se promete que las imágenes sean recientes ni equivalentes a vistas de dron.

Ejecuta los importadores de forma secuencial, porque ambos escriben el catálogo. Los límites de 400 ciudades y 40 MB son presupuestos de mantenimiento, no una cantidad garantizada. La disponibilidad de una foto adecuada y sus derechos determinan la cobertura real. Después de cambiar el catálogo, incrementa su versión y el parámetro `v` del recurso JavaScript para renovar la caché de HA.

El archivo `catalog-rejections.json` registra fotos que se descartan tras la revisión visual: por ejemplo, paisajes sin una vista urbana, primeros planos de una cubierta o elementos de avión que dominan el encuadre. La ausencia de una foto aceptable no se compensa con una imagen de otra ciudad. El empaquetador valida todos los WebP, genera créditos y hojas de miniaturas, y añade únicamente los archivos referenciados por el catálogo.

La selección predeterminada solo solicita al propio HA el catálogo y la foto seleccionada. No consulta Google ni APIs de geocodificación. Los enlaces externos de créditos no se abren automáticamente. No hace falta incluir toda la base mundial si solo hay fotos de un subconjunto: los registros describen la cobertura efectiva del paquete.
