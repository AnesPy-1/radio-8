from django.core.cache import cache

from .models import SiteSetting, SocialApp


def site_settings(request):
    site_setting = cache.get("site_setting")
    if site_setting is None:
        site_setting = SiteSetting.get_solo()
        cache.set("site_setting", site_setting, timeout=60 * 60 * 24)
    social_apps = cache.get("site_social_apps")
    if social_apps is None:
        social_apps = list(SocialApp.objects.filter(is_active=True).only("title", "url", "logo"))
        cache.set("site_social_apps", social_apps, timeout=60 * 60 * 24)
    return {"site_setting": site_setting, "site_social_apps": social_apps}
