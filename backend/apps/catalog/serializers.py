from rest_framework import serializers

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

    def create(self, validated_data):
        prices_data = validated_data.pop("prices", [])
        product = Product.objects.create(**validated_data)
        for price in prices_data:
            ProductPrice.objects.update_or_create(product=product, currency=price["currency"], defaults={"selling_price": price["selling_price"]})
        return product

    def update(self, instance, validated_data):
        prices_data = validated_data.pop("prices", None)
        for key, value in validated_data.items():
            setattr(instance, key, value)
        instance.save()
        if prices_data is not None:
            for price in prices_data:
                ProductPrice.objects.update_or_create(product=instance, currency=price["currency"], defaults={"selling_price": price["selling_price"]})
        return instance
