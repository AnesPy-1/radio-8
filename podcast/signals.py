from django.core.cache import cache
from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver

from .models import Comment, Episode, Rating, SiteSetting, SocialApp


@receiver([post_save, post_delete], sender=Episode)
def clear_cache_on_episode_change(**kwargs):
    cache.clear()


@receiver([post_save, post_delete], sender=SiteSetting)
def clear_cache_on_setting_change(**kwargs):
    cache.clear()


@receiver([post_save, post_delete], sender=SocialApp)
def clear_cache_on_social_app_change(**kwargs):
    cache.clear()


@receiver([post_save, post_delete], sender=Comment)
def clear_cache_on_comment_change(**kwargs):
    cache.clear()


@receiver([post_save, post_delete], sender=Rating)
def clear_cache_on_rating_change(**kwargs):
    cache.clear()
