from django.urls import path

from . import views

urlpatterns = [
    path("", views.home, name="home"),
    path("episodes/", views.episodes, name="episodes"),
    path("episodes/<int:pk>/", views.episode_detail, name="episode_detail"),
    path("episodes/<int:pk>/play/", views.episode_play, name="episode_play"),
    path("episodes/<int:pk>/comment/", views.comment_create, name="comment_create"),
    path("comments/<int:pk>/delete/", views.comment_delete, name="comment_delete"),
    path("episodes/<int:pk>/rate/", views.submit_rating, name="submit_rating"),
    path("donate/", views.donation, name="donation"),
    # SEO URLs
    path("sitemap.xml", views.sitemap, name="sitemap"),
    path("robots.txt", views.robots_txt, name="robots"),
]
