from django.contrib import messages
from django.contrib.admin.views.decorators import staff_member_required
from django.db.models import Avg, Count, F
from django.core.cache import cache
from django.http import JsonResponse
from django.core.paginator import Paginator
from django.shortcuts import get_object_or_404, redirect, render
from django.template.loader import render_to_string
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.cache import cache_page
from django.views.decorators.http import require_POST

from .forms import CommentForm
from .models import Comment, Episode, Rating


EPISODES_PER_PAGE = 6


# Cache with a new key prefix so template changes show immediately
@cache_page(60 * 60, key_prefix="home_v2")  # 1 hour
def home(request):
    episodes = Episode.objects.all()
    latest_episode = episodes.first()
    paginator = Paginator(episodes, EPISODES_PER_PAGE)
    page_number = request.GET.get("page")
    page_obj = paginator.get_page(page_number)

    return render(
        request,
        "podcast/home.html",
        {
            "page_obj": page_obj,
            "latest_episode": latest_episode,
        },
    )


@cache_page(60 * 60)  # 1 hour
def episodes(request):
    episodes_qs = Episode.objects.all()
    paginator = Paginator(episodes_qs, EPISODES_PER_PAGE)
    page_number = request.GET.get("page")
    page_obj = paginator.get_page(page_number)

    return render(
        request,
        "podcast/episodes.html",
        {
            "page_obj": page_obj,
        },
    )


@cache_page(60 * 60)  # 1 hour
def episode_detail(request, pk):
    episode = get_object_or_404(Episode, pk=pk)
    Episode.objects.filter(pk=episode.pk).update(view_count=F("view_count") + 1)
    episode.refresh_from_db(fields=["view_count"])
    comments = episode.comments.filter(status=Comment.Status.APPROVED)
    rating_stats = episode.ratings.aggregate(avg=Avg("score"), count=Count("id"))
    rating_avg = rating_stats.get("avg") or 0
    rating_count = rating_stats.get("count") or 0
    form = CommentForm()

    return render(
        request,
        "podcast/detail.html",
        {
            "episode": episode,
            "comments": comments,
            "comment_form": form,
            "rating_avg": round(rating_avg, 2) if rating_avg else 0,
            "rating_count": rating_count,
        },
    )


@csrf_exempt
@require_POST
def episode_play(request, pk):
    episode = get_object_or_404(Episode, pk=pk)
    Episode.objects.filter(pk=episode.pk).update(play_count=F("play_count") + 1)
    episode.refresh_from_db(fields=["play_count"])
    return JsonResponse({"play_count": episode.play_count})


@require_POST
def comment_create(request, pk):
    episode = get_object_or_404(Episode, pk=pk)
    form = CommentForm(request.POST)
    if form.is_valid():
        comment = form.save(commit=False)
        comment.episode = episode
        comment.status = Comment.Status.APPROVED
        comment.save()
        html = render_to_string(
            "podcast/partials/comment_item.html",
            {"comment": comment, "request": request},
        )
        count = episode.comments.filter(status=Comment.Status.APPROVED).count()
        response = {"success": True, "html": html, "count": count}
        cache.clear()  # invalidate cached pages so new comment appears
        if request.headers.get("x-requested-with") == "XMLHttpRequest":
            return JsonResponse(response)
        messages.success(request, "دیدگاه شما ثبت شد.")
        return redirect("episode_detail", pk=pk)
    if request.headers.get("x-requested-with") == "XMLHttpRequest":
        return JsonResponse({"success": False, "errors": form.errors}, status=400)
    messages.error(request, "ارسال دیدگاه ناموفق بود.")
    return redirect("episode_detail", pk=pk)


@staff_member_required
@require_POST
def comment_delete(request, pk):
    comment = get_object_or_404(Comment, pk=pk)
    comment.delete()
    cache.clear()  # ensure cached pages drop removed comment
    return JsonResponse({"success": True})


@require_POST
def submit_rating(request, pk):
    episode = get_object_or_404(Episode, pk=pk)
    try:
        score = int(request.POST.get("score"))
    except (TypeError, ValueError):
        return JsonResponse({"success": False, "error": "امتیاز نامعتبر است."}, status=400)

    if score < 1 or score > 5:
        return JsonResponse({"success": False, "error": "امتیاز باید بین ۱ تا ۵ باشد."}, status=400)

    Rating.objects.create(episode=episode, score=score)
    stats = episode.ratings.aggregate(avg=Avg("score"), count=Count("id"))
    cache.clear()  # let cached detail page reflect new rating counts
    return JsonResponse(
        {
            "success": True,
            "average": round(stats.get("avg") or 0, 2),
            "count": stats.get("count") or 0,
        }
    )


@cache_page(60 * 60 * 24)  # 24 hours
def donation(request):
    return render(request, "podcast/donation.html")


from django.http import HttpResponse
from django.urls import reverse


def sitemap(request):
    """Generate XML sitemap for SEO"""
    from django.contrib.sites.shortcuts import get_current_site
    
    site = get_current_site(request)
    domain = f"https://{site.domain}" if not request.is_secure() else f"https://{site.domain}"
    
    urls = []
    
    # Add home page with highest priority
    urls.append({
        "url": reverse("home"),
        "changefreq": "daily",
        "priority": "1.0",
    })
    
    # Add episodes list page
    urls.append({
        "url": reverse("episodes"),
        "changefreq": "daily",
        "priority": "0.9",
    })
    
    # Add donation page
    urls.append({
        "url": reverse("donation"),
        "changefreq": "monthly",
        "priority": "0.8",
    })
    
    # Add all episode detail pages
    episodes = Episode.objects.all()
    for episode in episodes:
        urls.append({
            "url": reverse("episode_detail", kwargs={"pk": episode.pk}),
            "changefreq": "monthly",
            "priority": "0.7",
            "lastmod": episode.created_at.isoformat(),
        })
    
    # Build XML
    xml_parts = ['<?xml version="1.0" encoding="UTF-8"?>']
    xml_parts.append('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    
    for url_info in urls:
        xml_parts.append("  <url>")
        full_url = domain + url_info["url"]
        xml_parts.append(f"    <loc>{full_url}</loc>")
        if "lastmod" in url_info:
            xml_parts.append(f"    <lastmod>{url_info['lastmod']}</lastmod>")
        xml_parts.append(f"    <changefreq>{url_info['changefreq']}</changefreq>")
        xml_parts.append(f"    <priority>{url_info['priority']}</priority>")
        xml_parts.append("  </url>")
    
    xml_parts.append("</urlset>")
    
    return HttpResponse("\n".join(xml_parts), content_type="application/xml")


def robots_txt(request):
    """Generate robots.txt for SEO"""
    content = """# رادیو ۸ SEO Robots Configuration
User-agent: *
Allow: /
Allow: /episodes/
Allow: /donate/
Allow: /admin/
Disallow: /admin/login/

# Sitemaps
Sitemap: https://radio8.local/sitemap.xml

# Crawl-delay to be respectful
Crawl-delay: 1

# Specific rules for search engines
User-agent: Googlebot
Allow: /
Crawl-delay: 0

User-agent: Bingbot
Allow: /
Crawl-delay: 1
"""
    return HttpResponse(content, content_type="text/plain")
