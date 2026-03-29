from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("podcast", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="sitesetting",
            name="banner_text",
            field=models.TextField(
                blank=True,
                default="?????????? ????? ???????? ????? ? ?????? ??????.",
                verbose_name="??? ???",
            ),
        ),
    ]
