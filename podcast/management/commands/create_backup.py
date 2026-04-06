import os
import secrets
from pathlib import Path

import pyzipper
from django.conf import settings
from django.core.management.base import BaseCommand
from django.utils import timezone

from podcast.models import BackupArchive


class Command(BaseCommand):
    help = "ساخت بکاپ رمزدار از دیتابیس و رسانه‌ها + پاکسازی بکاپ‌های قدیمی"

    def add_arguments(self, parser):
        parser.add_argument(
            "--keep",
            type=int,
            default=settings.BACKUP_KEEP_COUNT,
            help="تعداد بکاپ‌هایی که نگه داشته می‌شود (پیش‌فرض: مقدار تنظیم‌شده در settings)",
        )
        parser.add_argument(
            "--password",
            type=str,
            help="رمز اختصاصی برای فایل زیپ (در صورت عدم ارسال به صورت رندوم ساخته می‌شود)",
        )

    def handle(self, *args, **options):
        backup_root = Path(settings.BACKUP_ROOT)
        backup_root.mkdir(parents=True, exist_ok=True)

        password = options.get("password") or secrets.token_urlsafe(12)
        keep = max(1, int(options.get("keep") or settings.BACKUP_KEEP_COUNT))

        timestamp = timezone.localtime().strftime("%Y%m%d-%H%M%S")
        filename = f"backup-{timestamp}.zip"
        archive_path = backup_root / filename

        self._build_archive(archive_path, password)
        size_bytes = archive_path.stat().st_size if archive_path.exists() else 0

        backup = BackupArchive.objects.create(
            file=filename, password=password, size_bytes=size_bytes
        )
        self.stdout.write(self.style.SUCCESS(f"Backup created: {filename} (password: {password})"))

        deleted = self._prune_old_backups(keep)
        if deleted:
            self.stdout.write(self.style.NOTICE(f"Deleted {deleted} old backup(s)."))

        return f"Backup saved to {archive_path}"

    def _build_archive(self, archive_path: Path, password: str):
        db_path = Path(settings.DATABASES["default"]["NAME"])
        media_root = Path(settings.MEDIA_ROOT)

        with pyzipper.AESZipFile(
            archive_path, "w", compression=pyzipper.ZIP_LZMA, encryption=pyzipper.WZ_AES
        ) as zf:
            zf.setpassword(password.encode())
            if db_path.exists():
                zf.write(db_path, arcname=db_path.name)
            if media_root.exists():
                for root, _, files in os.walk(media_root):
                    for fname in files:
                        full_path = Path(root) / fname
                        arcname = Path("media") / full_path.relative_to(media_root)
                        zf.write(full_path, arcname=arcname)

    def _prune_old_backups(self, keep: int) -> int:
        qs = BackupArchive.objects.order_by("-created_at")
        to_delete = list(qs[keep:])
        for backup in to_delete:
            try:
                if backup.file and Path(backup.file.path).exists():
                    Path(backup.file.path).unlink()
            except Exception:
                pass
            backup.delete()
        return len(to_delete)
