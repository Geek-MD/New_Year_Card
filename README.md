[![Geek-MD - New Year's Card](https://img.shields.io/static/v1?label=Geek-MD&message=New%20Year%27s%20Card&color=blue&logo=github)](https://github.com/Geek-MD/New_Year_Card)
[![Stars](https://img.shields.io/github/stars/Geek-MD/New_Year_Card?style=social)](https://github.com/Geek-MD/New_Year_Card)
[![Forks](https://img.shields.io/github/forks/Geek-MD/New_Year_Card?style=social)](https://github.com/Geek-MD/New_Year_Card)

[![GitHub Release](https://img.shields.io/github/release/Geek-MD/New_Year_Card?include_prereleases&sort=semver&color=blue)](https://github.com/Geek-MD/New_Year_Card/releases)
[![License](https://img.shields.io/badge/License-MIT-blue)](https://github.com/Geek-MD/New_Year_Card/blob/main/LICENSE)
[![HACS Custom Repository](https://img.shields.io/badge/HACS-Custom%20Repository-blue)](https://hacs.dev/)

[![CI](https://github.com/Geek-MD/New_Year_Card/actions/workflows/ci.yaml/badge.svg)](https://github.com/Geek-MD/New_Year_Card/actions/workflows/ci.yaml)
[![Validate](https://github.com/Geek-MD/New_Year_Card/actions/workflows/validate.yaml/badge.svg)](https://github.com/Geek-MD/New_Year_Card/actions/workflows/validate.yaml)
[![ESLint](https://img.shields.io/badge/lint-ESLint-4B32C3?logo=eslint)](https://eslint.org/)
[![Ruff](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/astral-sh/ruff/main/assets/badge/v2.json)](https://github.com/astral-sh/ruff)

<!-- ha-marketplace:exclude-start -->
[![Open your Home Assistant instance and open New Year's Card in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=Geek-MD&repository=New_Year_Card&category=plugin)
<!-- ha-marketplace:exclude-end -->

# New Year's Card

Current card version: **1.2.0**.

A Lovelace card with an aerial photograph, a New Year countdown, and fireworks. It automatically selects an image **included in the package** using Home Assistant's coordinates. It works without Google, API keys, external geocoding, or a Python service.

See the [changelog](CHANGELOG.md) for release notes.

## ✨ Preview

![New Year greeting and fireworks over Santiago](docs/previews/new-year-celebration.jpg)

## 🛠 Installation

New Year's Card is a **Dashboard** repository (`plugin`), with no backend integration to install. Marketplace groups custom cards under **Dashboard** (shown as **Panel de control** in Spanish); there is no separate **Card** repository type. Installing it adds the card resource, not an entire dashboard.

<!-- ha-marketplace:exclude-start -->

### Option 1: Marketplace (Home Assistant 2026.11 or newer)

Marketplace is built into Home Assistant and replaces HACS. This repository is currently added as a custom repository, rather than searched for in the default catalog.

1. Open the **Marketplace** badge above, or go to **Settings → Marketplace → Add from link**.
2. Enter `https://github.com/Geek-MD/New_Year_Card` and choose **Dashboard** if asked. Connect your GitHub account if Home Assistant requests it for custom repositories.
3. Open **New Year's Card**, select **Install**, and confirm the version.
4. Reload your browser. Marketplace installs the module, catalog, and photographs under `/config/www/community/New_Year_Card/` and normally registers the dashboard resource automatically.
5. Add a manual card with the YAML shown below. No city or language settings are needed.

Version 1.1.0 also contained an unused experimental integration, so Marketplace could report that the repository contained multiple item types. Choose **Dashboard / Panel de control** for that version. Version 1.1.1 removes the integration files. If Marketplace still reads the older release, select a corrected version once published, or the corrected default branch after it has been merged.

If you manage dashboard resources in YAML, add the module yourself under `lovelace.resources`:

```yaml
lovelace:
  resources:
    - url: /local/community/New_Year_Card/New_Year_Card.js?v=5
      type: module
```

For future GitHub releases, `release/New_Year_Card.zip` is the Marketplace archive to attach to the release. ZIP installation requires Home Assistant 2026.12 or newer; installation from the repository uses the committed `dist/` directory.

### Option 2: Legacy HACS (Home Assistant 2026.10 or older)

1. In HACS, open **Custom repositories**, add `https://github.com/Geek-MD/New_Year_Card`, and select **Dashboard** (called **Lovelace** or **Plugin** in some versions).
2. Install **New Year's Card** and reload the browser.
3. Verify that `/hacsfiles/New_Year_Card/New_Year_Card.js` is registered as a **JavaScript Module**. Add it under dashboard Resources if it is missing.
4. Add the manual card shown below.

Legacy HACS uses `dist/`, including the nested catalog images. Marketplace replaces HACS on newer Home Assistant versions; do not install the old HACS integration there.

### Option 3: Manual installation

1. Extract `release/new-year-card-local.zip` and copy the entire `new-year-card` folder to `/config/www/new-year-card` in HA.
2. Under **Settings → Dashboards → Resources**, register `/local/new-year-card/new-year-card.js?v=5` as a **JavaScript Module**. When updating an existing installation, also change this version number and reload the dashboard to refresh the catalog and photo caches. You may need to enable advanced mode in your profile to see Resources.
3. Reload your browser and add the card shown below.

<!-- ha-marketplace:exclude-end -->

### Add the card to a dashboard

Edit your dashboard, add a **Manual** card, and use:

```yaml
type: custom:new-year-card
```

For manual installation, keep the following folder structure:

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

There is no backend integration to install, no search service to configure, and no city or language options to set. The unused experimental HA bridge was removed in version 1.1.1 to avoid mixed repository detection. If you manually installed that experimental bridge, remove its `new_year_card:` configuration and `/config/custom_components/new_year_card/` directory, then restart HA; the local card works independently.

## ⚙️ Choose a custom background

Administrators see a **⚙️ button in the top corner** of the card. Open it to enter a direct HTTPS image URL or a local path such as `/local/photos/my-city.webp`. A live preview loads before **Save** becomes available.

![Background settings with image preview](docs/previews/background-settings.jpg)

- **Save** stores `image_provider: custom` and `image_url` in this card's Home Assistant dashboard configuration. The background changes after Home Assistant accepts the save.
- **Reset** removes the image override and returns to the automatic photograph selected from HA's coordinates.
- **Cancel** or Escape closes the window without changing the card. Failed image loads and failed saves leave the existing background unchanged.

The URL is saved on Home Assistant, not in browser local storage. Other devices using the same dashboard receive the stored configuration; reload the dashboard if a device still displays its previous state. Each device must be able to access the image URL. The image file is not uploaded or copied to Home Assistant by this dialog.

Direct saving requires an administrator and a dashboard managed through the UI (storage mode). On YAML-managed dashboards, the dialog explains that the file must be edited instead; it does not pretend to save. Save a newly added card in its dashboard before using the button. If another user edits the dashboard while the window is open, close and reopen it before saving. Unknown or ambiguous custom dashboard wrappers are refused instead of changing another card.

For a YAML dashboard, use:

```yaml
type: custom:new-year-card
image_provider: custom
image_url: /local/photos/my-city.webp
```

To restore automatic selection in YAML, remove `image_provider` and `image_url`. The installed module, card type, and location/language defaults stay the same. The settings dialog follows all ten supported card languages.

## 🌍 Automatic selection and coverage

The catalog uses identifiers and coordinates from [GeoNames](https://www.geonames.org/). City data and photographs are separate resources: GeoNames does not automatically provide a licensed aerial photograph of every city. Each bundled photograph is selected and documented individually.

This version covers **115 cities in 56 countries and territories**, with **105 unique images** totaling 10.62 MB. The complete manual-installation ZIP is approximately 10.8 MB. Each photograph averages about 99 KiB; the browser only downloads the one selected for HA's location.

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

## 🎆 Clock, language, and celebration

The countdown uses the actual clock and HA's time zone. The message and countdown occupy separate blocks, with the countdown between any introductory and closing text required by the selected language. At midnight, the message changes to the localized equivalent of “Happy New Year,” accompanied by fireworks. The greeting remains visible for 24 hours before the countdown advances to the following year.

The language follows the HA user's settings. Spanish, English, French, German, Italian, Portuguese, Dutch, Catalan, Japanese, and Chinese are included; other languages fall back to English. Regional variants are supported. The animation pauses when the tab is hidden, stops when the card is disconnected, and uses a static display with `prefers-reduced-motion`.

## 🧪 Development and validation

Install the development dependencies before running checks:

```sh
npm ci
python -m pip install -r requirements-dev.txt
```

```sh
npm test
npm run lint
npm run check
ruff check .
yamllint .github/workflows .yamllint.yaml
python -m unittest discover -s test -p 'test_*.py'
python scripts/package_catalog.py
npm run demo
```

Open [the local preview](http://localhost:8124/demo.html). The preview has no configuration panel; it simulates the coordinates of an instance in Santiago and uses the local photograph. It uses the actual clock and the browser's language and time zone. In HA, the location and time zone come from the instance.

To preview the greeting and fireworks, open [the celebration scene](http://localhost:8124/demo.html?scene=celebration). Use `?scene=transition` to start ten seconds before midnight. These explicit demo scenes simulate time only in the preview; the default preview and installed card use the actual clock.

`test/browser.html` checks rendering, local photo selection and updates when HA's location changes, missing coverage, translations, the midnight transition, errors, cleanup, and narrow layouts. `test/settings-browser.html` exercises the modal, real image previews, shared dashboard saves, reset, permissions, failed saves, stale previews, and concurrent edits with simulated HA state. Add `?distribution` to either test page to check the installed module. The Node tests also verify that the photographs exist and their dimensions match the catalog, and test dashboard persistence and card identity.

The **CI** workflow runs ESLint, Ruff, YAML lint, unit tests, and distribution checks on pull requests and pushes to `main`. The **Validate** workflow runs `hacs/action` with `category: plugin` on pull requests, pushes to `main`, daily, and on demand. HACS validation is separate from admission to the default Marketplace catalog. These workflows validate the frontend card; the optional experimental Python bridge is not the installed Marketplace component.

Packaging updates `dist/` with the `New_Year_Card.js` entry point, local catalog, images, credits, and MIT license. It also creates the manual installation ZIP and `release/New_Year_Card.zip`, whose files are at the archive root. Distribution tests check that the committed files and ZIP contain every referenced photograph and match the source. Commit regenerated `dist/` files whenever the module or catalog changes.

## ⚙️ Advanced options and experimental code

Normal use requires no additional options. The card retains `height` (420 by default), `celebration_hours` (24), `language`, `time_zone`, `city`, and coordinate overrides for development. `city` changes only the label, not the geographic selection.

The default provider is `local`. The `custom`, `commons`, and `maptiler` providers remain from earlier experiments. The historical `google` API client is also retained, but its HA bridge is no longer distributed and it is not a supported installation option. The [experimental notes](docs/automatic-images.md) describe that earlier research. The [image source research](docs/image-sources.md) documents the differences between providers.

## 📄 License

The code is distributed under the [MIT License](LICENSE). Photographs and GeoNames data retain their separate licenses and usage conditions, documented in [CREDITS.md](assets/cities/CREDITS.md).
