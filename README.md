# New Year Card for Home Assistant

A Lovelace card with an aerial photograph, a New Year countdown, and fireworks. It automatically selects an image **included in the package** using Home Assistant's coordinates. It works without Google, API keys, external geocoding, or a Python service.

See the [changelog](CHANGELOG.md) for release notes.

## Installation

1. Extract `release/new-year-card-local.zip` and copy the entire `new-year-card` folder to `/config/www/new-year-card` in HA.
2. Under **Settings → Dashboards → Resources**, register `/local/new-year-card/new-year-card.js?v=3` as a **JavaScript Module**. When updating an existing installation, also change this version number and reload the dashboard to refresh the catalog and photo caches. You may need to enable advanced mode in your profile to see Resources.
3. Add the card to your dashboard:

```yaml
type: custom:new-year-card
```

Keep the following folder structure:

```text
new-year-card/
  new-year-card.js
  city-catalog.json
  assets/cities/
    santiago.webp
    new-york.webp
    ...
    CREDITS.md
```

There is no need to install `custom_components/new_year_card`, configure a search service, or set city or language options. Earlier Google integration attempts remain available as experimental tools and do not participate in the default behavior.

## Automatic selection and coverage

The catalog uses identifiers and coordinates from [GeoNames](https://www.geonames.org/). City data and photographs are separate resources: GeoNames does not automatically provide a licensed aerial photograph of every city. Each bundled photograph is selected and documented individually.

This version covers **115 cities in 56 countries and territories**, with **105 unique images** totaling 10.62 MB. The complete ZIP is approximately 10.7 MB. Each photograph averages about 99 KiB; the browser only downloads the one selected for HA's location.

Catalog examples:

| City | GeoNames identifier | Approximate radius | Photograph |
| --- | --- | --- | --- |
| Santiago, Chile | 3871336 | 35 km | LBM1948, 2013, CC BY-SA 4.0 |
| New York City, USA | 5128581 | 35 km | Clément Bardot, 2008, CC BY-SA 4.0 |

The card reads `hass.config.latitude` and `longitude`, calculates the distance to the included cities, and selects the nearest city whose coverage includes the location. It does not use the HA location label, such as “Home,” or the browser's location to select the photograph. If no included city covers the location, it displays a neutral background with a translated notice.

The radii represent approximate metropolitan coverage, **not municipal boundaries**. The [complete coverage list](docs/catalog-coverage.md) identifies the cities actually included; worldwide coverage is not guaranteed. Each browser loads only the selected photograph.

The collection combines aerial or elevated views from Wikimedia Commons with orbital photographs from NASA/ISS. The latter show urban patterns from space, often at night, with a different perspective from a drone photograph. Each credit identifies the source and view type. Commons photographs retain their individual licenses; NASA material is identified according to its [media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/), without assigning it a Creative Commons license. The package does not include third-party images with reserved rights or iStock photographs.

Images are distributed as WebP, with a maximum width of 1440 pixels and a limit of 155 KiB per file. Sources, authors, dates, and individual licenses are preserved; each conversion is disclosed in the credits. The original Santiago and New York photographs totaled 14.8 MB, while their WebP versions total about 218 KB. Identical images are included only once, even when they serve several cities in the same area.

To add cities, see [expanding the catalog](docs/local-catalog.md). Credits are retained in the card and in [CREDITS.md](assets/cities/CREDITS.md).

Catalog expansion uses `scripts/expand_catalog.py` for Commons and `scripts/expand_nasa.py` for NASA/ISS; `scripts/package_catalog.py` builds the package. These maintenance tools use Python, Pillow, and geonamescache; the installed card does not need them. The importers use caching and file size limits. The Commons importer respects server-requested waiting periods. The final selection is reviewed using thumbnail sheets and exclusions documented in `catalog-rejections.json`.

## Clock, language, and celebration

The countdown uses the actual clock and HA's time zone. The message and countdown occupy separate blocks, with the countdown between any introductory and closing text required by the selected language. At midnight, the message changes to the localized equivalent of “Happy New Year,” accompanied by fireworks. The greeting remains visible for 24 hours before the countdown advances to the following year.

The language follows the HA user's settings. Spanish, English, French, German, Italian, Portuguese, Dutch, Catalan, Japanese, and Chinese are included; other languages fall back to English. Regional variants are supported. The animation pauses when the tab is hidden, stops when the card is disconnected, and uses a static display with `prefers-reduced-motion`.

## Development

```sh
npm test
npm run check
npm run demo
```

Open [the local preview](http://localhost:8124/demo.html). The preview has no configuration panel; it simulates the coordinates of an instance in Santiago and uses the local photograph. It uses the actual clock and the browser's language and time zone. In HA, the location and time zone come from the instance.

To preview the greeting and fireworks, open [the celebration scene](http://localhost:8124/demo.html?scene=celebration). Use `?scene=transition` to start ten seconds before midnight. These explicit demo scenes simulate time only in the preview; the default preview and installed card use the actual clock.

`test/browser.html` checks rendering, local photo selection and updates when HA's location changes, missing coverage, translations, the midnight transition, errors, cleanup, and narrow layouts. The Node tests also verify that the photographs exist and their dimensions match the catalog.

## Advanced options and experimental code

Normal use requires no additional options. The card retains `height` (420 by default), `celebration_hours` (24), `language`, `time_zone`, `city`, and coordinate overrides for development. `city` changes only the label, not the geographic selection.

The default provider is `local`. The `custom`, `commons`, `maptiler`, and `google` providers remain available from earlier experiments. The `google` provider requires the service and bridge described in the [experimental documentation](docs/automatic-images.md) and has not been verified as operational in this environment. The [image source research](docs/image-sources.md) documents the differences between providers.

## License

The code is distributed under the [MIT License](LICENSE). Photographs and GeoNames data retain their separate licenses and usage conditions, documented in [CREDITS.md](assets/cities/CREDITS.md).
