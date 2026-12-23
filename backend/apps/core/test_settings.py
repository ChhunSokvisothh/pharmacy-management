from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.test import TestCase
from rest_framework.test import APIClient

from .models import PharmacySettings


User = get_user_model()


class PharmacySettingsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.manager = User.objects.create_user(username="settings-manager", password="A-Long-Test-Password-2026")
        self.manager.groups.add(Group.objects.create(name="Manager"))
        self.cashier = User.objects.create_user(username="settings-cashier", password="A-Long-Test-Password-2026")
        self.cashier.groups.add(Group.objects.create(name="Cashier"))

    def test_settings_require_authentication(self):
        response = self.client.get("/api/v1/settings/pharmacy/")
        self.assertEqual(response.status_code, 403)

    def test_manager_can_read_and_update_settings(self):
        self.client.force_authenticate(user=self.manager)
        initial = self.client.get("/api/v1/settings/pharmacy/")
        self.assertEqual(initial.status_code, 200)
        self.assertEqual(initial.data["default_currency"], "USD")

        response = self.client.patch(
            "/api/v1/settings/pharmacy/",
            {"pharmacy_name": "Family Pharmacy", "khr_per_usd": "4100.00", "expiry_warning_days": 60},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["pharmacy_name"], "Family Pharmacy")
        self.assertEqual(PharmacySettings.objects.get(pk=1).expiry_warning_days, 60)

    def test_cashier_can_view_but_cannot_change_settings(self):
        self.client.force_authenticate(user=self.cashier)
        self.assertEqual(self.client.get("/api/v1/settings/pharmacy/").status_code, 200)
        denied = self.client.patch(
            "/api/v1/settings/pharmacy/", {"pharmacy_name": "Unauthorized"}, format="json"
        )
        self.assertEqual(denied.status_code, 403)

    def test_invalid_exchange_rate_and_rounding_are_rejected(self):
        self.client.force_authenticate(user=self.manager)
        invalid_rate = self.client.patch(
            "/api/v1/settings/pharmacy/", {"khr_per_usd": "0"}, format="json"
        )
        self.assertEqual(invalid_rate.status_code, 400)
        invalid_rounding = self.client.patch(
            "/api/v1/settings/pharmacy/", {"khr_rounding_increment": 37}, format="json"
        )
        self.assertEqual(invalid_rounding.status_code, 400)
