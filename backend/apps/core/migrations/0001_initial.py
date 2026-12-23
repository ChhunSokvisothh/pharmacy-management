from django.db import migrations, models
import django.core.validators


class Migration(migrations.Migration):
    initial = True
    dependencies = []
    operations = [
        migrations.CreateModel(
            name="PharmacySettings",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("pharmacy_name", models.CharField(default="Clément AOSOT Pharmacy", max_length=180)),
                ("phone", models.CharField(blank=True, max_length=40)),
                ("email", models.EmailField(blank=True, max_length=254)),
                ("address", models.TextField(blank=True)),
                ("default_currency", models.CharField(choices=[("USD", "US Dollar"), ("KHR", "Cambodian Riel")], default="USD", max_length=3)),
                ("khr_per_usd", models.DecimalField(decimal_places=2, default=4100, max_digits=14, validators=[django.core.validators.MinValueValidator(1)], help_text="Number of Cambodian riel per US dollar.")),
                ("khr_rounding_increment", models.PositiveSmallIntegerField(choices=[(1, "1"), (10, "10"), (100, "100"), (500, "500"), (1000, "1000")], default=100)),
                ("low_stock_default", models.DecimalField(decimal_places=2, default=5, max_digits=12, validators=[django.core.validators.MinValueValidator(0)])),
                ("expiry_warning_days", models.PositiveIntegerField(default=90)),
                ("language", models.CharField(choices=[("en", "English"), ("km", "Khmer")], default="en", max_length=2)),
                ("receipt_header", models.CharField(blank=True, max_length=180)),
                ("receipt_footer", models.CharField(blank=True, max_length=500)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={"verbose_name": "pharmacy settings", "verbose_name_plural": "pharmacy settings"},
        ),
    ]
