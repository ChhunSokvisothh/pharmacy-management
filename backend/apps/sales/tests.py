import uuid
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.catalog.models import Product, ProductPrice


@override_settings(DEBUG=True)
class CheckoutTests(APITestCase):
    def setUp(self):
        user = get_user_model().objects.create_user(username="cashier", password="test-password-123")
        self.client.force_authenticate(user)
        self.product = Product.objects.create(
            name="Paracetamol 500mg",
            unit="strip",
            stock_quantity=Decimal("10.00"),
            average_cost_usd=Decimal("0.25"),
        )
        ProductPrice.objects.create(product=self.product, currency="USD", selling_price=Decimal("0.50"))
        ProductPrice.objects.create(product=self.product, currency="KHR", selling_price=Decimal("2000.00"))

    def as_manager(self):
        user = get_user_model().objects.get(username="cashier")
        user.groups.add(Group.objects.get_or_create(name="Manager")[0])

    def checkout(self, quantity="2", amount_paid="2.00", key=None):
        return self.client.post(
            "/api/v1/sales/checkout/",
            {
                "currency": "USD",
                "payment_method": "cash",
                "amount_paid": amount_paid,
                "items": [{"product_id": str(self.product.id), "quantity": quantity}],
            },
            format="json",
            HTTP_IDEMPOTENCY_KEY=str(key or uuid.uuid4()),
        )

    def test_checkout_records_sale_and_decreases_stock(self):
        response = self.checkout()
        self.assertEqual(response.status_code, 201)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_quantity, Decimal("8.00"))
        self.assertEqual(response.data["total"], "1.00")
        self.assertEqual(response.data["change_amount"], "1.00")

    def test_insufficient_stock_does_not_create_sale(self):
        response = self.checkout(quantity="11", amount_paid="10.00")
        self.assertEqual(response.status_code, 400)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_quantity, Decimal("10.00"))

    def test_repeated_idempotency_key_does_not_double_charge_or_decrement_stock(self):
        key = uuid.uuid4()
        first = self.checkout(key=key)
        second = self.checkout(key=key)
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 200)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_quantity, Decimal("8.00"))

    def test_checkout_requires_idempotency_key(self):
        response = self.client.post(
            "/api/v1/sales/checkout/",
            {
                "currency": "USD",
                "payment_method": "cash",
                "amount_paid": "1.00",
                "items": [{"product_id": str(self.product.id), "quantity": "1"}],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_reports_use_completed_sales_and_keep_currency_totals_separate(self):
        self.as_manager()
        self.checkout()
        day = timezone.localdate().isoformat()
        response = self.client.get(f"/api/v1/reports/overview/?start_date={day}&end_date={day}")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["sales"]["transactions"], 1)
        self.assertEqual(response.data["sales"]["by_currency"][0]["currency"], "USD")
        self.assertEqual(response.data["sales"]["by_currency"][0]["total"], "1.00")
        self.assertEqual(response.data["payment_methods"][0]["currency"], "USD")
        self.assertEqual(response.data["top_products"][0]["product_name"], "Paracetamol 500mg")

    def test_sales_csv_export_returns_csv(self):
        self.as_manager()
        self.checkout()
        day = timezone.localdate().isoformat()
        response = self.client.get(f"/api/v1/reports/sales.csv?start_date={day}&end_date={day}")
        self.assertEqual(response.status_code, 200)
        self.assertIn("text/csv", response["Content-Type"])
        self.assertIn(b"Paracetamol 500mg", response.content)
