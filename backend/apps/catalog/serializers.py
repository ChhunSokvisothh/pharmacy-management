from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from apps.sales.models import StockMovement

from .models import Category, Product, ProductPrice


class CategorySerializer(serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Category
        fields = ["id", "name", "description", "is_active", "product_count", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]


class ProductPriceSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductPrice
        fields = ["id", "currency", "selling_price", "updated_at"]
        read_only_fields = ["id", "updated_at"]


class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    prices = ProductPriceSerializer(many=True, required=False)

    class Meta:
        model = Product
        fields = [
            "id", "category", "category_name", "barcode", "name", "generic_name",
            "description", "unit", "stock_quantity", "low_stock_threshold",
            "average_cost_usd", "track_expiry", "is_active", "prices",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    @transaction.atomic
    def create(self, validated_data):
        prices_data = validated_data.pop("prices", [])
        product = Product.objects.create(**validated_data)
        self._save_prices(product, prices_data)
        if product.stock_quantity > 0:
            StockMovement.objects.create(
                product=product, movement_type="opening",
                quantity_delta=product.stock_quantity, quantity_after=product.stock_quantity,
            )
        return product

    @transaction.atomic
    def update(self, instance, validated_data):
        prices_data = validated_data.pop("prices", None)
        # Stock only changes through sales, purchases and adjustments, so that
        # an edit form opened earlier cannot overwrite newer stock.
        validated_data.pop("stock_quantity", None)
        instance = Product.objects.select_for_update().get(pk=instance.pk)
        for key, value in validated_data.items():
            setattr(instance, key, value)
        instance.save()
        if prices_data is not None:
            self._save_prices(instance, prices_data)
        return instance

    @staticmethod
    def _save_prices(product, prices_data):
        for price in prices_data:
            ProductPrice.objects.update_or_create(
                product=product, currency=price["currency"],
                defaults={"selling_price": price["selling_price"]},
            )


class StockAdjustmentSerializer(serializers.Serializer):
    quantity = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0"))
    reason = serializers.CharField(max_length=255)
