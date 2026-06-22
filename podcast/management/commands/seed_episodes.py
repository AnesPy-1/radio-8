from datetime import timedelta
from io import BytesIO
import os
import wave

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand

from podcast.models import Episode, SiteSetting

try:
    from PIL import Image
except Exception:
    Image = None


def build_fake_cover(index):
    if Image is None:
        return ContentFile(b"fake", name=f"cover-{index}.jpg")

    img = Image.new("RGB", (900, 900), color=(56, 189, 248))
    buffer = BytesIO()
    img.save(buffer, format="PNG")
    return ContentFile(buffer.getvalue(), name=f"cover-{index}.png")


def build_fake_audio(index):
    buffer = BytesIO()
    with wave.open(buffer, "wb") as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(16000)
        wav_file.writeframes(b"\x00\x00" * 16000)
    return ContentFile(buffer.getvalue(), name=f"episode-{index}.wav")


class Command(BaseCommand):
    help = "Seed 20 fake episodes for testing."

    def add_arguments(self, parser):
        parser.add_argument("--count", type=int, default=20)
        parser.add_argument(
            "--refresh-audio",
            action="store_true",
            help="Replace existing tiny/invalid audio files with a valid WAV.",
        )

    def handle(self, *args, **options):
        count = options["count"]
        refresh_audio = options["refresh_audio"]
        SiteSetting.get_solo()

        created = 0
        refreshed = 0
        for i in range(1, count + 1):
            title = f"Episode {i:02d}"
            existing = Episode.objects.filter(title=title).first()
            if existing:
                if not refresh_audio:
                    continue
                if not self._needs_audio_refresh(existing):
                    continue
                existing.audio_file.delete(save=False)
                existing.audio_file.save(f"episode-{i}.wav", build_fake_audio(i), save=False)
                if not existing.duration:
                    existing.duration = timedelta(minutes=12 + i)
                existing.save()
                refreshed += 1
                continue

            episode = Episode(
                title=title,
                description=(
                    "توضیح کوتاه تستی برای حاشیه بیت. "
                    "این متن صرفاً برای بررسی ظاهر رابط کاربری است."
                ),
                duration=timedelta(minutes=12 + i),
            )
            episode.cover_image.save(f"cover-{i}.png", build_fake_cover(i), save=False)
            episode.audio_file.save(f"episode-{i}.wav", build_fake_audio(i), save=False)
            episode.save()
            created += 1

        summary = f"Created {created} episodes."
        if refresh_audio:
            summary += f" Refreshed {refreshed} audio files."
        self.stdout.write(self.style.SUCCESS(summary))

    @staticmethod
    def _needs_audio_refresh(episode):
        if not episode.audio_file:
            return True
        try:
            size = episode.audio_file.size
            if size is None:
                size = os.path.getsize(episode.audio_file.path)
        except Exception:
            return True
        return size <= 4096
