from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase


class CatalogApiTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_superuser(username="catalog-admin", password="test-password-123")
        self.client.force_authenticate(self.user)

    def test_category_can_be_created(self):
        response = self.client.post("/api/v1/categories/", {"name": "Pain relief"}, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["name"], "Pain relief")

    def test_product_can_be_created_with_usd_and_khr_prices(self):
        category = self.client.post("/api/v1/categories/", {"name": "Analgesics"}, format="json")
        response = self.client.post(
            "/api/v1/products/",
            {
                "category": category.data["id"],
                "name": "Paracetamol 500mg",
                "generic_name": "Paracetamol",
                "unit": "strip",
                "stock_quantity": "20",
                "low_stock_threshold": "5",
                "average_cost_usd": "0.25",
                "track_expiry": True,
                "is_active": True,
                "prices": [
                    {"currency": "USD", "selling_price": "0.50"},
                    {"currency": "KHR", "selling_price": "2000.00"},
                ],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(len(response.data["prices"]), 2)
        self.assertEqual(response.data["category_name"], "Analgesics")

    def test_product_search_returns_matching_item(self):
        self.client.post("/api/v1/products/", {"name": "Vitamin C 500mg"}, format="json")
        response = self.client.get("/api/v1/products/?search=Vitamin")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
