from django.urls import path

from . import views

urlpatterns = [
    path("", views.home, name="home"),
    path("episodes/", views.episodes, name="episodes"),
    path("episodes/<int:pk>/", views.episode_detail, name="episode_detail"),
    path("episodes/<int:pk>/play/", views.episode_play, name="episode_play"),
]
