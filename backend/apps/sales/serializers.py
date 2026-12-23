from decimal import Decimal

from rest_framework import serializers


class CheckoutItemSerializer(serializers.Serializer):
    product_id = serializers.UUIDField()
    quantity = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))


class CheckoutSerializer(serializers.Serializer):
    currency = serializers.ChoiceField(choices=["USD", "KHR"])
    payment_method = serializers.ChoiceField(choices=["cash", "bank_transfer", "card", "other"])
    amount_paid = serializers.DecimalField(max_digits=16, decimal_places=2, min_value=0)
    items = CheckoutItemSerializer(many=True, allow_empty=False)

    def validate_items(self, items):
        ids = [item["product_id"] for item in items]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError("A product can only appear once in the cart.")
        return items
