from datetime import date
from decimal import Decimal

from django.urls import reverse
from rest_framework.test import APITestCase

from apps.catalog.models import Product
from .models import Purchase, StockBatch, Supplier


class PurchasingApiTests(APITestCase):
    def setUp(self):
        self.product = Product.objects.create(name="Test medicine", unit="box", stock_quantity=Decimal("10"), average_cost_usd=Decimal("1.0000"))
        self.supplier = Supplier.objects.create(name="Test supplier")

    def test_receiving_purchase_increases_stock_and_records_batch(self):
        response = self.client.post("/api/v1/purchases/", {
            "supplier_id": str(self.supplier.id),
            "currency": "USD",
            "exchange_rate_to_usd": "1",
            "invoice_number": "INV-001",
            "items": [{
                "product_id": str(self.product.id),
                "quantity": "5",
                "unit_cost": "1.5000",
                "expiry_date": "2028-12-31",
                "batch_number": "B-100",
            }],
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_quantity, Decimal("15"))
        self.assertEqual(self.product.average_cost_usd, Decimal("1.1667"))
        self.assertEqual(Purchase.objects.count(), 1)
        self.assertEqual(StockBatch.objects.get().quantity_remaining, Decimal("5"))
