from django.contrib import admin
from django.contrib import messages

from django.urls import path, reverse
from django.http import FileResponse, Http404
from django.utils.html import format_html
from django.utils.translation import gettext_lazy as _
from .models import Comment, Episode, Rating, SiteSetting, BackupArchive

admin.site.site_header = "پنل مدیریت پادکست رادیو ۸"
admin.site.site_title = "مدیریت رادیو ۸"
admin.site.index_title = "کنترل رادیو ۸"


@admin.register(SiteSetting)
class SiteSettingAdmin(admin.ModelAdmin):
    list_display = [
        "site_title",
        "has_banner",
        "has_logo",
        "has_bale",
        "has_eitaa",
        "donation_card_number",
        "donation_card_owner",
    ]
    search_fields = ["site_title"]
    fieldsets = (
        ("عمومی", {"fields": ("site_title", "banner_text", "banner_image", "logo")}),
        (
            "حمایت مالی",
            {
                "fields": (
                    "donation_message",
                    "donation_card_number",
                    "donation_card_owner",
                    "copyright_text",
                )
            },
        ),
        (
            "شبکه‌ها",
            {
                "fields": (
                    "bale_url",
                    "bale_logo",
                    "eitaa_url",
                    "eitaa_logo",
                )
            },
        ),
    )

    def has_banner(self, obj):
        return bool(obj.banner_image)

    def has_logo(self, obj):
        return bool(obj.logo)

    def has_bale(self, obj):
        return bool(obj.bale_url)

    def has_eitaa(self, obj):
        return bool(obj.eitaa_url)

    has_banner.boolean = True
    has_logo.boolean = True
    has_bale.boolean = True
    has_eitaa.boolean = True
    has_banner.short_description = "بنر دارد"
    has_logo.short_description = "لوگو دارد"
    has_bale.short_description = "لینک بله"
    has_eitaa.short_description = "لینک ایتا"

    def has_add_permission(self, request):
        if SiteSetting.objects.exists():
            return False
        return super().has_add_permission(request)


@admin.register(Episode)
class EpisodeAdmin(admin.ModelAdmin):
    list_display = ["title", "created_at", "duration_display", "play_count", "view_count"]
    list_filter = ["created_at"]
    search_fields = ["title", "description"]
    ordering = ["-created_at"]
    fieldsets = (
        ("اطلاعات اپیزود", {"fields": ("title", "description", "cover_image")}),
        ("فایل صوتی", {"fields": ("audio_file", "duration")}),
        ("آمار", {"fields": ("play_count", "view_count", "created_at")}),
    )

    def duration_display(self, obj):
        return obj.duration_display

    duration_display.short_description = "مدت زمان"


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ["name", "episode", "status", "created_at"]
    list_filter = ["status", "created_at"]
    search_fields = ["name", "body", "episode__title"]
    ordering = ["-created_at"]
    actions = ["approve_comments", "reject_comments"]

    def approve_comments(self, request, queryset):
        updated = queryset.exclude(status=Comment.Status.APPROVED).update(
            status=Comment.Status.APPROVED
        )
        if updated:
            self.message_user(request, f"{updated} دیدگاه تایید شد.", messages.SUCCESS)

    approve_comments.short_description = "تایید دیدگاه‌های انتخاب‌شده"

    def reject_comments(self, request, queryset):
        updated = queryset.exclude(status=Comment.Status.REJECTED).update(
            status=Comment.Status.REJECTED
        )
        if updated:
            self.message_user(request, f"{updated} دیدگاه رد شد.", messages.WARNING)

    reject_comments.short_description = "رد دیدگاه‌های انتخاب‌شده"


@admin.register(Rating)
class RatingAdmin(admin.ModelAdmin):
    list_display = ["episode", "score", "created_at"]
    list_filter = ["score", "created_at", "episode"]
    search_fields = ["episode__title"]
    ordering = ["-created_at"]


@admin.register(BackupArchive)
class BackupArchiveAdmin(admin.ModelAdmin):
    list_display = ["filename", "created_at", "size_mb", "password_display", "download_link"]
    readonly_fields = ["file", "password", "created_at", "size_bytes"]
    ordering = ["-created_at"]

    def get_urls(self):
        urls = super().get_urls()
        custom = [
            path(
                "<int:pk>/download/",
                self.admin_site.admin_view(self.download_backup),
                name="podcast_backup_download",
            )
        ]
        return custom + urls

    def password_display(self, obj):
        return format_html("<code>{}</code>", obj.password)

    password_display.short_description = "رمز فایل"

    def download_link(self, obj):
        url = reverse("admin:podcast_backup_download", args=[obj.pk])
        return format_html('<a class="button" href="{}">دانلود</a>', url)

    download_link.short_description = "دانلود"

    def download_backup(self, request, pk):
        try:
            backup = BackupArchive.objects.get(pk=pk)
        except BackupArchive.DoesNotExist:
            raise Http404("Backup not found")
        if not backup.file or not backup.file.path:
            raise Http404("File missing")
        response = FileResponse(open(backup.file.path, "rb"), as_attachment=True, filename=backup.filename)
        return response
