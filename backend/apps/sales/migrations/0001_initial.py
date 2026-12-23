import uuid
from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("catalog", "0001_initial"),
    ]
    operations = [
        migrations.CreateModel(
            name="Sale",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("receipt_number", models.CharField(db_index=True, max_length=32, unique=True)),
                ("idempotency_key", models.UUIDField(unique=True)),
                ("currency", models.CharField(choices=[("USD", "US Dollar"), ("KHR", "Cambodian Riel")], max_length=3)),
                ("subtotal", models.DecimalField(decimal_places=2, max_digits=16)),
                ("total", models.DecimalField(decimal_places=2, max_digits=16)),
                ("payment_method", models.CharField(choices=[("cash", "Cash"), ("bank_transfer", "Bank transfer"), ("card", "Card"), ("other", "Other")], max_length=20)),
                ("amount_paid", models.DecimalField(decimal_places=2, max_digits=16)),
                ("change_amount", models.DecimalField(decimal_places=2, default=0, max_digits=16)),
                ("status", models.CharField(default="completed", max_length=12)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("created_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, to=settings.AUTH_USER_MODEL)),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="StockMovement",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("movement_type", models.CharField(choices=[("opening", "Opening stock"), ("sale", "Sale"), ("adjustment", "Adjustment"), ("purchase", "Purchase"), ("void", "Sale reversal")], max_length=16)),
                ("quantity_delta", models.DecimalField(decimal_places=2, max_digits=12)),
                ("quantity_after", models.DecimalField(decimal_places=2, max_digits=12)),
                ("reference", models.CharField(blank=True, max_length=64)),
                ("note", models.CharField(blank=True, max_length=255)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("product", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="stock_movements", to="catalog.product")),
            ],
            options={"ordering": ["-created_at"], "indexes": [models.Index(fields=["product", "created_at"], name="sales_stock_prod_date_idx")]},
        ),
        migrations.CreateModel(
            name="SaleItem",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("product_name", models.CharField(max_length=180)),
                ("unit", models.CharField(max_length=20)),
                ("quantity", models.DecimalField(decimal_places=2, max_digits=12)),
                ("unit_price", models.DecimalField(decimal_places=2, max_digits=14)),
                ("line_total", models.DecimalField(decimal_places=2, max_digits=16)),
                ("product", models.ForeignKey(null=True, on_delete=django.db.models.deletion.PROTECT, to="catalog.product")),
                ("sale", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="items", to="sales.sale")),
            ],
        ),
    ]
