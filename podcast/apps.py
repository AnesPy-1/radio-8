from django.apps import AppConfig


class PodcastConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "podcast"

    def ready(self):
        # Import signal handlers to keep cache in sync with content changes.
        from django.core.cache import cache

        cache.clear()  # drop stale cached pages on startup/reload
        from . import signals  # noqa: F401
