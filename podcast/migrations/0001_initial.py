from django.db import migrations, models
import django.core.validators
import podcast.validators


class Migration(migrations.Migration):

    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="SiteSetting",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("site_title", models.CharField(default="Radio 8", max_length=120)),
                ("banner_image", models.ImageField(blank=True, null=True, upload_to="site/")),
                ("logo", models.ImageField(blank=True, null=True, upload_to="site/")),
            ],
            options={
                "verbose_name": "Site Setting",
                "verbose_name_plural": "Site Settings",
            },
        ),
        migrations.CreateModel(
            name="Episode",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=200)),
                ("description", models.TextField()),
                (
                    "audio_file",
                    models.FileField(
                        upload_to="episodes/audio/",
                        validators=[
                            django.core.validators.FileExtensionValidator(["mp3", "wav", "m4a", "ogg", "aac"]),
                            podcast.validators.AudioFileSizeValidator(),
                        ],
                    ),
                ),
                ("cover_image", models.ImageField(upload_to="episodes/covers/")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("duration", models.DurationField(blank=True, null=True)),
                ("play_count", models.PositiveIntegerField(default=0)),
            ],
            options={
                "ordering": ["-created_at"],
            },
        ),
    ]