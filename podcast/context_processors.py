from django.core.cache import cache

from .models import SiteSetting


def site_settings(request):
    site_setting = cache.get("site_setting")
    if site_setting is None:
        site_setting = SiteSetting.get_solo()
        cache.set("site_setting", site_setting, timeout=60 * 60 * 24)
    return {"site_setting": site_setting}
