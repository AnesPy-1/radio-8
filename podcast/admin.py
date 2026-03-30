from django.contrib import admin
from django.contrib import messages

from .models import Comment, Episode, Rating, SiteSetting

admin.site.site_header = "پنل مدیریت پادکست رادیو ۸"
admin.site.site_title = "مدیریت رادیو ۸"
admin.site.index_title = "کنترل رادیو ۸"


@admin.register(SiteSetting)
class SiteSettingAdmin(admin.ModelAdmin):
    list_display = [
        "site_title",
        "has_banner",
        "has_logo",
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
                )
            },
        ),
    )

    def has_banner(self, obj):
        return bool(obj.banner_image)

    def has_logo(self, obj):
        return bool(obj.logo)

    has_banner.boolean = True
    has_logo.boolean = True
    has_banner.short_description = "بنر دارد"
    has_logo.short_description = "لوگو دارد"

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
