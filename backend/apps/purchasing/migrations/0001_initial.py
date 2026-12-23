import uuid
from django.db import migrations, models
import django.db.models.deletion
import django.core.validators


class Migration(migrations.Migration):
    initial = True
    dependencies = [
        ("catalog", "0001_initial"),
        ("sales", "0001_initial"),
    ]
    operations = [
        migrations.CreateModel(
            name="Supplier",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("name", models.CharField(max_length=180)),
                ("contact_person", models.CharField(blank=True, max_length=120)),
                ("phone", models.CharField(blank=True, max_length=40)),
                ("email", models.EmailField(blank=True, max_length=254)),
                ("address", models.CharField(blank=True, max_length=255)),
                ("notes", models.TextField(blank=True)),
                ("is_active", models.BooleanField(default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={"ordering": ["name"]},
        ),
        migrations.CreateModel(
            name="Purchase",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("reference", models.CharField(max_length=60, unique=True)),
                ("invoice_number", models.CharField(blank=True, max_length=100)),
                ("currency", models.CharField(choices=[("USD", "US Dollar"), ("KHR", "Cambodian Riel")], default="USD", max_length=3)),
                ("exchange_rate_to_usd", models.DecimalField(decimal_places=4, default=1, max_digits=14)),
                ("subtotal", models.DecimalField(decimal_places=2, default=0, max_digits=16)),
                ("notes", models.TextField(blank=True)),
                ("received_at", models.DateTimeField(auto_now_add=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("supplier", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name="purchases", to="purchasing.supplier")),
            ],
            options={"ordering": ["-received_at"]},
        ),
        migrations.CreateModel(
            name="PurchaseItem",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("quantity", models.DecimalField(decimal_places=2, max_digits=12, validators=[django.core.validators.MinValueValidator(0.01)])),
                ("unit_cost", models.DecimalField(decimal_places=4, max_digits=14, validators=[django.core.validators.MinValueValidator(0)])),
                ("line_total", models.DecimalField(decimal_places=2, max_digits=16)),
                ("expiry_date", models.DateField(blank=True, null=True)),
                ("batch_number", models.CharField(blank=True, max_length=100)),
                ("product", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="purchase_items", to="catalog.product")),
                ("purchase", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="items", to="purchasing.purchase")),
            ],
        ),
        migrations.CreateModel(
            name="StockBatch",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("batch_number", models.CharField(blank=True, max_length=100)),
                ("expiry_date", models.DateField(blank=True, db_index=True, null=True)),
                ("quantity_received", models.DecimalField(decimal_places=2, max_digits=12)),
                ("quantity_remaining", models.DecimalField(decimal_places=2, max_digits=12)),
                ("received_at", models.DateTimeField(auto_now_add=True)),
                ("product", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="stock_batches", to="catalog.product")),
                ("purchase_item", models.OneToOneField(on_delete=django.db.models.deletion.PROTECT, related_name="stock_batch", to="purchasing.purchaseitem")),
            ],
            options={"ordering": ["expiry_date", "received_at"]},
        ),
        migrations.AddIndex(
            model_name="stockbatch",
            index=models.Index(fields=["product", "expiry_date"], name="purch_batch_prod_exp_idx"),
        ),
    ]
