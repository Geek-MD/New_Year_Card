# Changelog

Notable changes to New Year's Card are documented here. Version numbers follow `package.json`.

## 1.1.1

### Changed

- Renamed the card to **New Year's Card** in the card picker, Marketplace metadata, documentation, and demo. Existing YAML identifiers and resource filenames remain compatible.

### Fixed

- Removed the unused `custom_components/new_year_card` experimental HA bridge, which made Marketplace detect both an integration and a dashboard plugin.
- Clarified that Marketplace's **Dashboard** category includes custom cards and does not install a complete dashboard.
- Added a regression check that the repository does not contain a backend integration directory, alongside the existing distribution checks.
- Updated the historical image-search documentation and migration notes for anyone who manually installed the experimental bridge. The local card and its city catalog require no backend component.

## 1.1.0

### Repository validation and installation

- Added the shared Geek-MD README badge layout, CI status badges, a Marketplace link, and a celebration screenshot.
- Documented Marketplace installation, legacy HACS installation, dashboard resource registration, and manual installation in English.
- Added HACS metadata for the dashboard plugin, a complete committed `dist/` directory, and a Marketplace ZIP containing the local image catalog.
- Added GitHub Actions for ESLint, Ruff, YAML lint, unit tests, distribution validation, and the official HACS action.

### Added

- A Home Assistant dashboard card with an automatic city background, a New Year countdown, and animated fireworks at midnight.
- A countdown based on the actual clock and Home Assistant's time zone, with a greeting that remains visible for 24 hours after midnight.
- Ten languages selected from the Home Assistant user's language, including regional variants and an English fallback.
- A bundled catalog of 115 cities in 56 countries and territories, selected using Home Assistant's coordinates without API keys or external requests during normal operation.
- 105 unique WebP photographs totaling 10.62 MB, with individual credits and usage conditions. The collection combines aerial or elevated views from Wikimedia Commons with NASA/ISS orbital views.
- Image size limits, duplicate image removal, catalog validation, coverage reports, and a ready-to-install ZIP containing the MIT code license and photo credits.
- A local preview with explicit celebration and ten-second transition scenes.
- Node, Python, and browser checks for the countdown, localization, city selection, image validation, and card lifecycle.
- An English README with installation, development, and licensing instructions.

### Accessibility and performance

- Static fireworks when reduced motion is preferred.
- Animation pauses in hidden tabs and stops when the card is disconnected.
- Only the selected city's photograph is loaded by each browser.

### Known limitations

- Coverage is limited to the bundled cities and approximate metropolitan radii. Uncovered locations display a neutral background and a localized notice.
- Orbital photographs differ from drone views and are often nighttime images.
- Earlier Google, live Commons, and MapTiler experiments remain optional; they are not required by the local provider and are not verified as available in this environment.
- Validation uses simulated Home Assistant state; installation on a live Home Assistant instance has not been tested.
