from decimal import Decimal
import uuid

from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework.test import APIClient

from apps.catalog.models import Product, ProductPrice
from apps.sales.models import SaleItem, StockMovement


class HardeningTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(User.objects.create_superuser("owner", "o@example.com", "pw"))
        self.product = Product.objects.create(
            name="=HYPERLINK()", stock_quantity=10, average_cost_usd=Decimal("0.5"), track_expiry=False,
        )
        ProductPrice.objects.create(product=self.product, currency="KHR", selling_price=4150)
        ProductPrice.objects.create(product=self.product, currency="USD", selling_price=0)

    def checkout(self, currency, paid):
        return self.client.post(
            "/api/v1/sales/checkout/",
            {"currency": currency, "payment_method": "cash", "amount_paid": paid,
             "items": [{"product_id": str(self.product.id), "quantity": "1"}]},
            format="json", HTTP_IDEMPOTENCY_KEY=str(uuid.uuid4()),
        )

    def test_page_size_is_honoured(self):
        Product.objects.bulk_create([Product(name=f"p{i}") for i in range(45)])
        response = self.client.get("/api/v1/products/?page_size=100")
        self.assertEqual(len(response.data["results"]), 46)

    def test_edit_cannot_overwrite_stock(self):
        self.client.patch(f"/api/v1/products/{self.product.id}/", {"stock_quantity": "99"}, format="json")
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_quantity, 10)

    def test_adjustment_is_recorded(self):
        url = f"/api/v1/products/{self.product.id}/adjust-stock/"
        response = self.client.post(url, {"quantity": "7", "reason": "Damaged"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(StockMovement.objects.get(movement_type="adjustment").quantity_delta, -3)

    def test_zero_price_cannot_be_sold(self):
        self.assertEqual(self.checkout("USD", "0").status_code, 400)

    def test_khr_total_is_rounded_and_cost_kept(self):
        response = self.checkout("KHR", "4200")
        self.assertEqual(response.data["total"], "4200.00")
        self.assertEqual(SaleItem.objects.get().unit_cost_usd, Decimal("0.5"))
        export = self.client.get("/api/v1/reports/sales.csv").content.decode()
        self.assertIn("'=HYPERLINK()", export)

    def test_cashier_cannot_read_reports(self):
        client = APIClient()
        client.force_authenticate(User.objects.create_user("cashier", password="pw"))
        self.assertEqual(client.get("/api/v1/reports/overview/").status_code, 403)
