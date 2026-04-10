# Generated migration for adding Eitaa and Bale logos to SiteSetting

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('podcast', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='sitesetting',
            name='eitaa_logo',
            field=models.ImageField(blank=True, help_text='لوگو ایتا برای نمایش در فوتر', null=True, upload_to='site/', verbose_name='لوگو ایتا'),
        ),
        migrations.AddField(
            model_name='sitesetting',
            name='bale_logo',
            field=models.ImageField(blank=True, help_text='لوگو بله برای نمایش در فوتر', null=True, upload_to='site/', verbose_name='لوگو بله'),
        ),
        migrations.AddField(
            model_name='sitesetting',
            name='eitaa_url',
            field=models.URLField(blank=True, default='https://eitaa.com', help_text='لینک کانال ایتا', verbose_name='لینک ایتا'),
        ),
        migrations.AddField(
            model_name='sitesetting',
            name='bale_url',
            field=models.URLField(blank=True, default='https://bale.app', help_text='لینک کانال بله', verbose_name='لینک بله'),
        ),
    ]
