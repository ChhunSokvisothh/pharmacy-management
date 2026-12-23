import uuid
from django.db import migrations, models
import django.db.models.deletion
import django.core.validators


class Migration(migrations.Migration):
    initial = True
    dependencies = []
    operations = [
        migrations.CreateModel(
            name="Category",
            fields=[
                ("id", models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False, serialize=False)),
                ("name", models.CharField(max_length=100, unique=True)),
                ("description", models.CharField(max_length=255, blank=True)),
                ("is_active", models.BooleanField(default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={"ordering": ["name"]},
        ),
        migrations.CreateModel(
            name="Product",
            fields=[
                ("id", models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False, serialize=False)),
                ("barcode", models.CharField(max_length=100, blank=True, db_index=True)),
                ("name", models.CharField(max_length=180)),
                ("generic_name", models.CharField(max_length=180, blank=True)),
                ("description", models.TextField(blank=True)),
                ("unit", models.CharField(max_length=20, choices=[("piece", "Piece"), ("box", "Box"), ("bottle", "Bottle"), ("pack", "Pack"), ("strip", "Strip"), ("tube", "Tube"), ("other", "Other")], default="piece")),
                ("stock_quantity", models.DecimalField(max_digits=12, decimal_places=2, default=0, validators=[django.core.validators.MinValueValidator(0)])),
                ("low_stock_threshold", models.DecimalField(max_digits=12, decimal_places=2, default=5, validators=[django.core.validators.MinValueValidator(0)])),
                ("average_cost_usd", models.DecimalField(max_digits=14, decimal_places=4, default=0, validators=[django.core.validators.MinValueValidator(0)])),
                ("track_expiry", models.BooleanField(default=True)),
                ("is_active", models.BooleanField(default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("category", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name="products", to="catalog.category")),
            ],
            options={"ordering": ["name"]},
        ),
        migrations.AddConstraint(model_name="product", constraint=models.UniqueConstraint(condition=models.Q(("barcode", ""), _negated=True), fields=("barcode",), name="catalog_unique_nonempty_barcode")),
        migrations.AddIndex(model_name="product", index=models.Index(fields=["name"], name="catalog_pro_name_4d6d7a_idx")),
        migrations.AddIndex(model_name="product", index=models.Index(fields=["is_active", "stock_quantity"], name="catalog_pro_is_acti_2f4a8c_idx")),
        migrations.CreateModel(
            name="ProductPrice",
            fields=[
                ("id", models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False, serialize=False)),
                ("currency", models.CharField(max_length=3, choices=[("USD", "US Dollar"), ("KHR", "Cambodian Riel")])),
                ("selling_price", models.DecimalField(max_digits=14, decimal_places=2, validators=[django.core.validators.MinValueValidator(0)])),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("product", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="prices", to="catalog.product")),
            ],
            options={"ordering": ["currency"]},
        ),
        migrations.AddConstraint(model_name="productprice", constraint=models.UniqueConstraint(fields=("product", "currency"), name="catalog_unique_product_currency_price")),
    ]
