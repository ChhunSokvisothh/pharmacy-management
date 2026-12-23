from rest_framework import serializers

from apps.catalog.models import Product
from .models import Purchase, PurchaseItem, Supplier


class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = ["id", "name", "contact_person", "phone", "email", "address", "notes", "is_active", "created_at"]
        read_only_fields = ["id", "created_at"]


class PurchaseItemInputSerializer(serializers.Serializer):
    product_id = serializers.UUIDField()
    quantity = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0.01)
    unit_cost = serializers.DecimalField(max_digits=14, decimal_places=4, min_value=0)
    expiry_date = serializers.DateField(required=False, allow_null=True)
    batch_number = serializers.CharField(max_length=100, required=False, allow_blank=True)


class PurchaseCreateSerializer(serializers.Serializer):
    supplier_id = serializers.UUIDField(required=False, allow_null=True)
    invoice_number = serializers.CharField(max_length=100, required=False, allow_blank=True)
    currency = serializers.ChoiceField(choices=["USD", "KHR"])
    exchange_rate_to_usd = serializers.DecimalField(max_digits=14, decimal_places=4, min_value=0.0001, default=1)
    notes = serializers.CharField(required=False, allow_blank=True)
    items = PurchaseItemInputSerializer(many=True, allow_empty=False)

    def validate(self, attrs):
        ids = [line["product_id"] for line in attrs["items"]]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError({"items": "Each product can appear only once per purchase. Combine its quantity."})
        if attrs["currency"] == "USD":
            attrs["exchange_rate_to_usd"] = 1
        return attrs


class PurchaseItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    unit = serializers.CharField(source="product.unit", read_only=True)

    class Meta:
        model = PurchaseItem
        fields = ["id", "product", "product_name", "unit", "quantity", "unit_cost", "line_total", "expiry_date", "batch_number"]


class PurchaseSerializer(serializers.ModelSerializer):
    supplier_name = serializers.CharField(source="supplier.name", read_only=True)
    items = PurchaseItemSerializer(many=True, read_only=True)

    class Meta:
        model = Purchase
        fields = ["id", "reference", "supplier", "supplier_name", "invoice_number", "currency", "exchange_rate_to_usd", "subtotal", "notes", "received_at", "items"]
