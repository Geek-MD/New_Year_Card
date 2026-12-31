# Historical image-search experiments

The installed New Year's Card uses its bundled city catalog. It does not run a Google search, start a Python service, or install a Home Assistant backend integration.

An earlier experiment used `image_service.py` to parse Google Images HTML and resolve a nearby city using GeoNames. A separate authenticated HA bridge exposed `/api/new_year_card/background`. That bridge was never verified as a working Google image source in a live HA instance. Google returned JavaScript-required HTML without extractable original image URLs during the recorded trial.

Version 1.1.1 removes the experimental `custom_components/new_year_card` files. Their presence made Marketplace recognize two repository types: integration and dashboard plugin. Moving the card into `dist/` alone did not remove that second detection. Marketplace calls custom card repositories **Dashboard** (`plugin`), including **Panel de control** in Spanish; a separate Card category is not expected.

The HTML parsing service and its seven unit tests remain as maintenance research. Catalog importers also reuse its HTTPS download helper. They are not runtime dependencies of the installed card. The historical `google` provider in the JavaScript requires an external HA endpoint and is not a supported installation option now that the bridge is no longer distributed.

If you manually installed the old experiment, remove its `new_year_card:` entry from `configuration.yaml` and its `/config/custom_components/new_year_card/` directory, then restart HA. Keep the card's dashboard resource and use the default local provider.

To install the current card, follow the Marketplace or manual instructions in [README.md](../README.md). No backend setup or API key is required.
