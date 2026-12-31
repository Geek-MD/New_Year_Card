"""Authenticated HA bridge to the local image selection service."""
from aiohttp import ClientError, ClientTimeout
from homeassistant.components.http import HomeAssistantView
from homeassistant.helpers.aiohttp_client import async_get_clientsession

DOMAIN = 'new_year_card'


async def async_setup(hass, config):
    settings = config.get(DOMAIN) or {}
    service_url = settings.get('service_url', 'http://127.0.0.1:8124').rstrip('/')

    class BackgroundView(HomeAssistantView):
        url = '/api/new_year_card/background'
        name = 'api:new_year_card:background'
        requires_auth = True

        async def get(self, request):
            # Always use the HA instance location, never the browser location,
            # timezone label, or a client-provided arbitrary city/search URL.
            params = {'latitude': hass.config.latitude, 'longitude': hass.config.longitude}
            try:
                session = async_get_clientsession(hass)
                async with session.get(f'{service_url}/api/new-year-background', params=params,
                                       timeout=ClientTimeout(total=180)) as response:
                    if response.status != 200:
                        return self.json({'error': 'Image selection service unavailable'}, status_code=503)
                    return self.json(await response.json())
            except (ClientError, TimeoutError):
                return self.json({'error': 'Image selection service unavailable'}, status_code=503)

    hass.http.register_view(BackgroundView)
    return True
