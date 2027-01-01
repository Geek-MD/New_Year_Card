# Changelog

Notable changes to New Year's Card are documented here. Version numbers follow `package.json`.

## 1.2.0

### Added

- A top-corner background settings button for administrators, with a localized floating dialog, image URL input, live preview, Save, Reset, and Cancel.
- Shared persistence in the selected card's HA dashboard configuration. No preferences are stored in browser local storage. Reset removes the override and restores automatic city selection.
- URL validation, image-load and save error handling, stale-preview cancellation, keyboard focus handling, and checks against concurrent dashboard edits.
- Explicit read-only guidance for YAML-managed dashboards, editor previews, and unsupported or ambiguous card contexts.
- Persistence tests covering nested and duplicate cards, permissions, reset, server errors, and configuration loaded by another device; browser checks for the complete modal flow.

### Changed

- Updated the runtime and package version to 1.2.0 and made the `dist/` layout explicit in `hacs.json`. The HACS manifest does not define a separate version field; Marketplace versions come from GitHub releases.
- The demo now includes temporary background controls backed by simulated dashboard state, with an explicit notice that it does not change a real HA instance.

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
