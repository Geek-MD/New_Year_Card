# Selección automática por ciudad

La tarjeta pide una imagen al endpoint autenticado `/api/new_year_card/background`. El puente lee `hass.config.latitude` y `hass.config.longitude` del servidor HA, consulta el servicio local y devuelve la foto. No utiliza la ciudad del navegador, una ciudad fija ni la zona horaria para inferir la ubicación.

El servicio usa la base mundial de [GeoNames incluida en geonamescache](https://pypi.org/project/geonamescache/) para resolver la localidad más cercana offline. Esto es una aproximación por proximidad: cerca de límites o en zonas rurales puede devolver una localidad vecina. No es una comprobación de límites municipales. GeoNames distribuye sus datos bajo [CC BY](https://www.geonames.org/export/).

La búsqueda se construye con `urlencode`: por ejemplo, `q=New+York+City+aerial+view&udm=2`. El servicio descarga el HTML por HTTPS, lo parsea y extrae originales desde enlaces `imgres`, atributos de imagen y metadatos serializados. Conserva el orden del documento, elimina duplicados y descarta las miniaturas de Google. Revisa hasta 20 candidatos, leyendo las dimensiones reales de sus cabeceras en memoria (máximo 512 KiB por candidato), y selecciona el primer original horizontal de al menos 1200 × 675 píxeles. No confía en el ancho y alto declarados por el HTML. Los resultados pueden cambiar por región y con el tiempo.

Las selecciones se guardan por ciudad y país durante 24 horas. Si no se puede renovar una selección, se reutiliza la anterior de esa misma ciudad. Sin selección anterior, un fallo de Google devuelve un error; no se utiliza una fotografía de otra ciudad ni se presenta una foto fija como si acabara de encontrarse.

Tras un fallo se aplica una pausa de 20 minutos por ciudad antes de volver a consultar Google, evitando repetir solicitudes bloqueadas al recargar el panel.

## Instalación del servicio

En un equipo con Python 3.10 o posterior que sea accesible desde HA:

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python image_service.py
```

El servidor escucha solo en `127.0.0.1:8124`; no publica la búsqueda en la red. Debe compartir acceso a loopback con HA, o ponerse detrás de un proxy privado autenticado antes de usarlo desde otro equipo. Puedes usar `--port` para otro puerto.

No necesita Chrome, Chromium ni Playwright. Pillow lee las dimensiones de las imágenes y certifi proporciona certificados de confianza para la validación HTTPS, que permanece activada. La geocodificación utiliza la base de geonamescache.

## Instalación del puente HA

1. Copia `custom_components/new_year_card` a `/config/custom_components/new_year_card`.
2. Añade al `configuration.yaml` de HA:

```yaml
new_year_card:
```

3. Reinicia HA, registra el recurso JavaScript como indica el README y añade la tarjeta con únicamente `type: custom:new-year-card`.

El servicio predeterminado es `http://127.0.0.1:8124`. Si usas otro endpoint privado, indica `service_url` bajo `new_year_card` en el YAML de la integración. Esta es configuración de instalación del servicio; la tarjeta no tiene controles de ciudad, búsqueda, idioma ni escena.

## Disponibilidad y derechos

La página de Google no es una API estable. Puede contener resultados extraíbles o una página HTML que requiera JavaScript, consentimiento o verificación sin incluir las URLs originales. En esos casos el servicio comunica el tipo de respuesta y conserva la selección anterior si existe. No ejecuta JavaScript, no resuelve CAPTCHA ni evita las comprobaciones de Google.

El tamaño de una fotografía no acredita una licencia. El resultado enlaza siempre el origen; no se declara Creative Commons en resultados sin licencia confirmada. Para la obra de ESO `seggewiss-santiago`, el crédito confirmado es ESO/Seggewiss y la licencia es CC BY 4.0, según su [ficha en Commons](https://commons.wikimedia.org/wiki/File:An_aerial_view_of_Santiago_(seggewiss-santiago).jpg). Revisa los permisos antes de redistribuir otras fotografías seleccionadas.

## Pruebas

```sh
.venv/bin/python -m unittest discover -s test -p 'test_*.py'
```

Siete pruebas verifican la consulta por ciudad, extracción de originales desde HTML y datos serializados, orden y deduplicación, rechazo de enlaces rotos y tamaños insuficientes, lectura real de dimensiones JPEG, detección de respuestas sin resultados y caché separada por ciudad sin guardar coordenadas. Las comprobaciones reales del geocodificador devolvieron `Santiago` para `-33.4489,-70.6693` y `New York City` para `40.7128,-74.0060`. El puente requiere validación final en una instancia real de HA.

En la prueba HTTP directa del 30 de diciembre de 2026, Google devolvió 93 408 caracteres de HTML con un enlace `httpservice/retry/enablejs` y ninguna URL original extraíble. Esto demuestra que existe una respuesta HTML, pero esa respuesta concreta no contiene los resultados de imágenes. El servicio informa de esta situación. No se ha acreditado una selección automática real satisfactoria desde Google en este entorno. La vista previa conserva explícitamente la fotografía anterior autorizada de Santiago, rotulada «Foto de respaldo»; esta excepción es solo de la demo y no se aplica a otras ciudades ni a la integración HA.
