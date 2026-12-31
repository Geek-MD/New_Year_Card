# Fuentes investigadas

Consulta: 30 de diciembre de 2026. La cobertura, disponibilidad y planes pueden cambiar.

Actualización del catálogo local: la entrega usa fotografías incluidas de Commons y vistas orbitales NASA/ISS. La recomendación de servicios en tiempo de ejecución que sigue documenta la investigación inicial, previa a la decisión de distribuir imágenes con la tarjeta.

## Fuentes para el paquete local

NASA publica una [biblioteca de imágenes](https://images.nasa.gov/) y sus [condiciones de uso](https://www.nasa.gov/nasa-brand-center/images-and-media/). El catálogo acepta fotografías ISS del centro JSC sin avisos de terceros identificados y conserva los créditos. Su perspectiva orbital suele mostrar la trama urbana de día o de noche; no equivale a una fotografía de dron. La publicación en un sitio de NASA no basta por sí sola para asumir que todo material carece de derechos de terceros.

iStock ofrece vistas aéreas de [Santiago](https://www.istockphoto.com/photos/santiago) y [Nueva York](https://www.istockphoto.com/photos/new-york-aerial-view), entre otras ciudades. Sin embargo, su [explicación de licencias](https://www.istockphoto.com/blog/best-practices/copyright-licensing/stock-photos-image-licensing) y el [contrato de contenido](https://www.istockphoto.com/legal/license-agreement) restringen la descarga o redistribución de la imagen como archivo independiente. Un ZIP con fotografías WebP extraíbles necesita autorización que cubra expresamente esa distribución. No se compraron ni incorporaron fotografías de iStock.

## Investigación inicial de proveedores

| Fuente | Cobertura y tipo | Integración | Límites relevantes |
| --- | --- | --- | --- |
| [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Search_by_location) | Colección internacional de fotos, incluidas vistas aéreas; cobertura desigual | API pública, búsqueda por coordenadas y metadatos | No garantiza fotos aéreas de cada ciudad; respetar licencia y autoría de cada archivo |
| [MapTiler Satellite](https://www.maptiler.com/satellite/) | Mosaico mundial de imágenes satelitales y aéreas | API con clave y estilos satelitales | Es una vista cenital; detalle variable por región; consumo sujeto a plan |
| [Unsplash](https://unsplash.com/documentation) | Fotografías internacionales; búsqueda por ciudad y términos como «aerial» | API con clave; 50 peticiones/hora en modo demo | Sin garantía por ciudad; exige atribución, hotlinking y seguimiento de eventos de descarga o selección de fondo |
| [Pexels](https://www.pexels.com/api/) | Biblioteca internacional de fotos y vídeos | API gratuita con clave | La emisión de nuevas claves aparece pausada al consultar; no garantiza fotos aéreas de cada ciudad |
| [AirPano](https://service.airpano.com/) | Panoramas aéreos y banco de imágenes de destinos internacionales | Licenciamiento de contenido y panoramas | Requiere revisar la licencia del uso concreto; no se ha identificado una API pública general comparable a Commons |

## Recomendación

Para cubrir la mayor cantidad de ciudades y no depender de que alguien haya subido una fotografía específica, conviene una capa satelital mundial. [MapTiler documenta su cobertura y resolución por regiones](https://docs.maptiler.com/guides/map-tiling-hosting/data-hosting/satellite-maps/). Esto resuelve el fondo para unas coordenadas, aunque no equivale a una panorámica oblicua tomada desde un dron.

La [API de mapas estáticos](https://docs.maptiler.com/cloud/api/static-maps/) genera una imagen por coordenadas, zoom y dimensiones. La documentación indica que requiere un plan de pago. Las claves y condiciones del plan se gestionan en la cuenta del proveedor; la tarjeta no incluye una clave compartida.

Para fotografías aéreas y una primera configuración sin clave, Commons es útil. La tarjeta utiliza [búsquedas geográficas de CirrusSearch](https://www.mediawiki.org/wiki/Help:CirrusSearch/en#Geo_Search), términos de fotografía aérea y [metadatos de Imageinfo](https://www.mediawiki.org/wiki/API:Imageinfo). No existe una garantía de cobertura total ni una cifra verificable de ciudades con fotografías aéreas apropiadas. Conviene revisar la imagen seleccionada o fijar una foto local para un resultado editorial consistente.

Commons permite obtener [metadatos legibles por máquina](https://commons.wikimedia.org/wiki/Commons:Machine-readable_data), incluidos autor y licencia. La tarjeta muestra los [créditos de atribución](https://commons.wikimedia.org/wiki/Commons:Credit_line) disponibles y enlaza la página original; descarta imágenes que no puede atribuir con los datos reconocidos. Los metadatos pueden ser incompletos: revisa los términos de la foto si la redistribuyes. Las condiciones de MapTiler están en su [página de créditos y licencias](https://www.maptiler.com/copyright/).

Unsplash, Pexels y AirPano son alternativas para buscar una foto cuidadosamente elegida. No están integrados como proveedores automáticos en esta versión. Unsplash requiere [hotlinking](https://help.unsplash.com/en/articles/2511271-guideline-hotlinking-images) y [notificación de eventos equivalentes a descarga](https://unsplash.com/api-terms), incluida la selección de un fondo. Pexels publica sus [condiciones de API y atribución](https://www.pexels.com/api/documentation/) y advierte de la pausa de nuevas claves en su página de API. No se puede afirmar que alguna de estas bibliotecas tenga una foto aérea apropiada de todas las ciudades.

## Referencia de Home Assistant

La implementación sigue el contrato de [tarjetas personalizadas](https://contributors.home-assistant.io/frontend/custom-ui/card/): `setConfig`, propiedad `hass`, registro de elemento personalizado y opciones de tamaño del panel.
