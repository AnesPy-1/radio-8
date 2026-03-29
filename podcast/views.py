from django.contrib import messages
from django.http import JsonResponse
from django.core.paginator import Paginator
from django.db.models import F
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_exempt

from .forms import CommentForm
from .models import Comment, Episode


EPISODES_PER_PAGE = 6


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


def episode_detail(request, pk):
    episode = get_object_or_404(Episode, pk=pk)
    Episode.objects.filter(pk=episode.pk).update(view_count=F("view_count") + 1)
    episode.refresh_from_db(fields=["view_count"])
    comments = episode.comments.filter(status=Comment.Status.APPROVED)

    if request.method == "POST":
        form = CommentForm(request.POST)
        if form.is_valid():
            comment = form.save(commit=False)
            comment.episode = episode
            comment.status = Comment.Status.PENDING
            comment.save()
            messages.info(
                request,
                "دیدگاه شما در صف انتشار قرار گرفت. بعد از تایید مدیر نمایش داده می‌شود.",
            )
            return redirect(f"{request.path}#comments")
    else:
        form = CommentForm()

    return render(
        request,
        "podcast/detail.html",
        {
            "episode": episode,
            "comments": comments,
            "comment_form": form,
        },
    )


@csrf_exempt
@require_POST
def episode_play(request, pk):
    episode = get_object_or_404(Episode, pk=pk)
    Episode.objects.filter(pk=episode.pk).update(play_count=F("play_count") + 1)
    episode.refresh_from_db(fields=["play_count"])
    return JsonResponse({"play_count": episode.play_count})
