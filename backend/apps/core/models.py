from django.core.validators import MinValueValidator
from django.db import models


class PharmacySettings(models.Model):
    """Single-row operational settings for this pharmacy installation."""

    LANGUAGE_CHOICES = [("en", "English"), ("km", "Khmer")]

    pharmacy_name = models.CharField(max_length=180, default="Clément AOSOT Pharmacy")
    phone = models.CharField(max_length=40, blank=True)
    email = models.EmailField(blank=True)
    address = models.TextField(blank=True)
    default_currency = models.CharField(
        max_length=3, choices=[("USD", "US Dollar"), ("KHR", "Cambodian Riel")], default="USD"
    )
    khr_per_usd = models.DecimalField(
        max_digits=14, decimal_places=2, default=4100,
        validators=[MinValueValidator(1)],
        help_text="Number of Cambodian riel per US dollar.",
    )
    khr_rounding_increment = models.PositiveSmallIntegerField(choices=[(1, "1"), (10, "10"), (100, "100"), (500, "500"), (1000, "1000")], default=100)
    low_stock_default = models.DecimalField(
        max_digits=12, decimal_places=2, default=5, validators=[MinValueValidator(0)]
    )
    expiry_warning_days = models.PositiveIntegerField(default=90)
    language = models.CharField(max_length=2, choices=LANGUAGE_CHOICES, default="en")
    receipt_header = models.CharField(max_length=180, blank=True)
    receipt_footer = models.CharField(max_length=500, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "pharmacy settings"
        verbose_name_plural = "pharmacy settings"

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    def __str__(self):
        return self.pharmacy_name
