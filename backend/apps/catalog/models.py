import uuid

from django.core.validators import MinValueValidator
from django.db import models


class Category(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=100, unique=True)
    description = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Product(models.Model):
    UNIT_CHOICES = [
        ("piece", "Piece"),
        ("box", "Box"),
        ("bottle", "Bottle"),
        ("pack", "Pack"),
        ("strip", "Strip"),
        ("tube", "Tube"),
        ("other", "Other"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="products", null=True, blank=True)
    barcode = models.CharField(max_length=100, blank=True, db_index=True)
    name = models.CharField(max_length=180)
    generic_name = models.CharField(max_length=180, blank=True)
    description = models.TextField(blank=True)
    unit = models.CharField(max_length=20, choices=UNIT_CHOICES, default="piece")
    stock_quantity = models.DecimalField(max_digits=12, decimal_places=2, default=0, validators=[MinValueValidator(0)])
    low_stock_threshold = models.DecimalField(max_digits=12, decimal_places=2, default=5, validators=[MinValueValidator(0)])
    average_cost_usd = models.DecimalField(max_digits=14, decimal_places=4, default=0, validators=[MinValueValidator(0)])
    track_expiry = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(fields=["barcode"], condition=~models.Q(barcode=""), name="catalog_unique_nonempty_barcode"),
        ]
        indexes = [
            models.Index(fields=["name"], name="catalog_pro_name_4d6d7a_idx"),
            models.Index(fields=["is_active", "stock_quantity"], name="catalog_pro_is_acti_2f4a8c_idx"),
        ]

    def __str__(self):
        return self.name


class ProductPrice(models.Model):
    CURRENCY_CHOICES = [("USD", "US Dollar"), ("KHR", "Cambodian Riel")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="prices")
    currency = models.CharField(max_length=3, choices=CURRENCY_CHOICES)
    selling_price = models.DecimalField(max_digits=14, decimal_places=2, validators=[MinValueValidator(0)])
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["currency"]
        constraints = [
            models.UniqueConstraint(fields=["product", "currency"], name="catalog_unique_product_currency_price"),
        ]

    def __str__(self):
        return f"{self.product.name} - {self.currency}"
