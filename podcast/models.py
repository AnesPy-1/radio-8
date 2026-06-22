from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator
from django.db import models
from django.core.files.storage import FileSystemStorage
from django.utils import timezone
from django.utils.deconstruct import deconstructible
from .validators import AudioFileSizeValidator


@deconstructible
class BackupStorage(FileSystemStorage):
    def __init__(self):
        super().__init__(location=str(settings.BACKUP_ROOT))

    def deconstruct(self):
        return ("podcast.models.BackupStorage", [], {})


backup_storage = BackupStorage()


class SiteSetting(models.Model):
    site_title = models.CharField("عنوان سایت", max_length=120, default="حاشیه بیت")
    banner_image = models.ImageField("بنر سایت", upload_to="site/", blank=True, null=True)
    banner_text = models.TextField(
        "متن بنر",
        blank=True,
        default="داستان‌های تازه، ریتم‌های آرام، و صداهای فکرشده.",
    )
    logo = models.ImageField("لوگو", upload_to="site/", blank=True, null=True)
    donation_card_number = models.CharField(
        "شماره کارت",
        max_length=24,
        blank=True,
        help_text="شماره کارت برای حمایت مالی",
    )
    donation_card_owner = models.CharField(
        "نام صاحب کارت",
        max_length=120,
        blank=True,
        help_text="نام درج‌شده روی کارت",
    )
    donation_message = models.CharField(
        "متن دعوت به حمایت",
        max_length=240,
        blank=True,
        default="اگر از پادکست لذت می‌برید، حمایت شما دلگرم‌کننده است.",
    )
    copyright_text = models.CharField(
        "متن کپی‌رایت",
        max_length=240,
        blank=True,
        default="© 2026 حاشیه بیت. همه حقوق محفوظ است.",
    )
    footer_tagline = models.CharField(
        "متن فوتر",
        max_length=240,
        blank=True,
        default="پادکست داستان‌ها و تجربه‌های شنیدنی با حال و هوای فارسی.",
    )
    show_credit = models.BooleanField(
        "نمایش تگ سازنده",
        default=True,
        help_text="اگر فعال باشد تگ «ساخته شده با ❤️ ...» در فوتر نمایش داده می‌شود.",
    )
    eitaa_logo = models.ImageField(
        "لوگو ایتا",
        upload_to="site/",
        blank=True,
        null=True,
        help_text="لوگو ایتا برای نمایش در فوتر",
    )
    bale_logo = models.ImageField(
        "لوگو بله",
        upload_to="site/",
        blank=True,
        null=True,
        help_text="لوگو بله برای نمایش در فوتر",
    )
    eitaa_url = models.URLField(
        "لینک ایتا",
        blank=True,
        default="https://eitaa.com",
        help_text="لینک کانال ایتا",
    )
    bale_url = models.URLField(
        "لینک بله",
        blank=True,
        default="https://bale.app",
        help_text="لینک کانال بله",
    )

    class Meta:
        verbose_name = "تنظیمات سایت"
        verbose_name_plural = "تنظیمات سایت"

    def clean(self):
        super().clean()
        if not self.pk and SiteSetting.objects.exists():
            raise ValidationError("Only one SiteSetting instance is allowed.")

    def save(self, *args, **kwargs):
        # نگه می‌داریم که کرِدیت همیشه فعال بماند و از ادمین تغییر نکند
        self.show_credit = True
        self.full_clean()
        return super().save(*args, **kwargs)

    @classmethod
    def get_solo(cls):
        setting = cls.objects.first()
        if setting:
            return setting
        return cls.objects.create(site_title="حاشیه بیت")

    def __str__(self):
        return self.site_title


class SocialApp(models.Model):
    title = models.CharField("نام اپلیکیشن", max_length=80)
    url = models.URLField("لینک")
    logo = models.ImageField("لوگو", upload_to="site/social/")
    sort_order = models.PositiveIntegerField("ترتیب نمایش", default=0)
    is_active = models.BooleanField("فعال", default=True)

    class Meta:
        ordering = ["sort_order", "id"]
        verbose_name = "اپلیکیشن اجتماعی"
        verbose_name_plural = "اپلیکیشن‌های اجتماعی"

    def __str__(self):
        return self.title


class Episode(models.Model):
    title = models.CharField("عنوان", max_length=200)
    description = models.TextField("توضیحات")
    audio_file = models.FileField(
        "فایل صوتی",
        upload_to="episodes/audio/",
        validators=[
            FileExtensionValidator(["mp3", "wav", "m4a", "ogg", "aac"]),
            AudioFileSizeValidator(),
        ],
    )
    cover_image = models.ImageField("کاور", upload_to="episodes/covers/")
    created_at = models.DateTimeField("تاریخ ایجاد", default=timezone.now)
    duration = models.DurationField("مدت زمان", blank=True, null=True)
    play_count = models.PositiveIntegerField("تعداد پخش", default=0)
    view_count = models.PositiveIntegerField("تعداد بازدید", default=0)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "اپیزود"
        verbose_name_plural = "اپیزودها"

    def save(self, *args, **kwargs):
        if not self.duration:
            self.duration = self._auto_duration() or self.duration
        return super().save(*args, **kwargs)

    def _auto_duration(self):
        try:
            from mutagen import File as MutagenFile
        except Exception:
            return None

        if not self.audio_file:
            return None

        try:
            audio = MutagenFile(self.audio_file)
            if audio and audio.info and getattr(audio.info, "length", None):
                return timedelta(seconds=int(audio.info.length))
        except Exception:
            return None
        return None

    @property
    def duration_display(self):
        if not self.duration:
            return ""
        total_seconds = int(self.duration.total_seconds())
        minutes, seconds = divmod(total_seconds, 60)
        hours, minutes = divmod(minutes, 60)
        if hours:
            return f"{hours:d}:{minutes:02d}:{seconds:02d}"
        return f"{minutes:d}:{seconds:02d}"

    def __str__(self):
        return self.title

    @property
    def play_count_display(self):
        count = self.play_count or 0
        if count < 1000:
            return str(count)
        value = count / 1000
        formatted = f"{value:.1f}".rstrip("0").rstrip(".")
        return f"{formatted}k"

    @property
    def view_count_display(self):
        count = self.view_count or 0
        if count < 1000:
            return str(count)
        value = count / 1000
        formatted = f"{value:.1f}".rstrip("0").rstrip(".")
        return f"{formatted}k"


class Comment(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "در انتظار"
        APPROVED = "approved", "تایید شده"
        REJECTED = "rejected", "رد شده"

    episode = models.ForeignKey(
        Episode, on_delete=models.CASCADE, related_name="comments", verbose_name="اپیزود"
    )
    name = models.CharField("نام", max_length=120)
    body = models.TextField("متن دیدگاه")
    status = models.CharField(
        "وضعیت",
        max_length=20,
        choices=Status.choices,
        default=Status.APPROVED,
    )
    created_at = models.DateTimeField("تاریخ ایجاد", auto_now_add=True)
    updated_at = models.DateTimeField("آخرین تغییر", auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "دیدگاه"
        verbose_name_plural = "دیدگاه‌ها"

    def __str__(self):
        return f"{self.name} روی {self.episode.title}"

    @property
    def is_public(self):
        return self.status == self.Status.APPROVED


class Rating(models.Model):
    episode = models.ForeignKey(
        Episode,
        on_delete=models.CASCADE,
        related_name="ratings",
        verbose_name="اپیزود",
    )
    score = models.PositiveSmallIntegerField("امتیاز", choices=[(i, i) for i in range(1, 6)])
    created_at = models.DateTimeField("تاریخ ثبت", auto_now_add=True)

    class Meta:
        verbose_name = "امتیاز"
        verbose_name_plural = "امتیازها"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.episode.title} - {self.score}"


class BackupArchive(models.Model):
    file = models.FileField("فایل بکاپ", storage=backup_storage, upload_to="")
    password = models.CharField("رمز فایل", max_length=64)
    created_at = models.DateTimeField("تاریخ ایجاد", auto_now_add=True)
    size_bytes = models.BigIntegerField("حجم (بایت)")

    class Meta:
        verbose_name = "بکاپ"
        verbose_name_plural = "بکاپ‌ها"
        ordering = ["-created_at"]

    def __str__(self):
        return Path(self.file.name).name

    @property
    def filename(self):
        return Path(self.file.name).name

    def size_mb(self):
        return round(self.size_bytes / (1024 * 1024), 2)

    size_mb.short_description = "حجم (MB)"
