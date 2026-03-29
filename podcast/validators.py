from django.conf import settings
from django.core.exceptions import ValidationError
from django.utils.deconstruct import deconstructible


@deconstructible
class AudioFileSizeValidator:
    def __call__(self, value):
        max_size = settings.MAX_AUDIO_FILE_SIZE_MB * 1024 * 1024
        if value.size > max_size:
            raise ValidationError(
                f"Audio file size must be under {settings.MAX_AUDIO_FILE_SIZE_MB}MB."
            )