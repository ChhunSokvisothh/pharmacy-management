import uuid

from django.conf import settings
from django.db import models


class Sale(models.Model):
    CURRENCY_CHOICES = [("USD", "US Dollar"), ("KHR", "Cambodian Riel")]
    PAYMENT_METHODS = [("cash", "Cash"), ("bank_transfer", "Bank transfer"), ("card", "Card"), ("other", "Other")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    receipt_number = models.CharField(max_length=32, unique=True, db_index=True)
    idempotency_key = models.UUIDField(unique=True)
    currency = models.CharField(max_length=3, choices=CURRENCY_CHOICES)
    subtotal = models.DecimalField(max_digits=16, decimal_places=2)
    total = models.DecimalField(max_digits=16, decimal_places=2)
    payment_method = models.CharField(max_length=20, choices=PAYMENT_METHODS)
    amount_paid = models.DecimalField(max_digits=16, decimal_places=2)
    change_amount = models.DecimalField(max_digits=16, decimal_places=2, default=0)
    status = models.CharField(max_length=12, default="completed")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class SaleItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    sale = models.ForeignKey(Sale, related_name="items", on_delete=models.PROTECT)
    product = models.ForeignKey("catalog.Product", null=True, on_delete=models.PROTECT)
    product_name = models.CharField(max_length=180)
    unit = models.CharField(max_length=20)
    quantity = models.DecimalField(max_digits=12, decimal_places=2)
    unit_price = models.DecimalField(max_digits=14, decimal_places=2)
    line_total = models.DecimalField(max_digits=16, decimal_places=2)
    # Cost when sold. Null for sales recorded before this field existed.
    unit_cost_usd = models.DecimalField(max_digits=14, decimal_places=4, null=True, blank=True)


class StockMovement(models.Model):
    TYPES = [("opening", "Opening stock"), ("sale", "Sale"), ("adjustment", "Adjustment"), ("purchase", "Purchase"), ("void", "Sale reversal")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    product = models.ForeignKey("catalog.Product", related_name="stock_movements", on_delete=models.PROTECT)
    movement_type = models.CharField(max_length=16, choices=TYPES)
    quantity_delta = models.DecimalField(max_digits=12, decimal_places=2)
    quantity_after = models.DecimalField(max_digits=12, decimal_places=2)
    reference = models.CharField(max_length=64, blank=True)
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["product", "created_at"], name="sales_stock_prod_date_idx")]
