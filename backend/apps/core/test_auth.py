from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.test import TestCase
from rest_framework.test import APIClient


User = get_user_model()


class SessionAuthenticationTests(TestCase):
    def setUp(self):
        self.client = APIClient(enforce_csrf_checks=True)
        self.user = User.objects.create_user(username="pharmacy-admin", password="A-Long-Test-Password-2026")

    def test_session_endpoint_rejects_anonymous_requests(self):
        response = self.client.get("/api/v1/auth/session/")
        self.assertEqual(response.status_code, 403)

    def test_login_requires_csrf_and_creates_persistent_session(self):
        csrf = self.client.get("/api/v1/auth/csrf/")
        self.assertEqual(csrf.status_code, 200)
        token = csrf.data["csrfToken"]
        denied = self.client.post("/api/v1/auth/login/", {"username": "pharmacy-admin", "password": "A-Long-Test-Password-2026"}, format="json")
        self.assertEqual(denied.status_code, 403)

        response = self.client.post(
            "/api/v1/auth/login/",
            {"username": "pharmacy-admin", "password": "A-Long-Test-Password-2026"},
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["username"], "pharmacy-admin")
        self.assertEqual(self.client.session.get_expiry_age(), 60 * 60 * 24 * 30)

    def test_invalid_password_is_rejected(self):
        self.client.get("/api/v1/auth/csrf/")
        token = self.client.cookies["csrftoken"].value
        response = self.client.post(
            "/api/v1/auth/login/",
            {"username": "pharmacy-admin", "password": "wrong"},
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, 400)


    def test_cashier_cannot_create_supplier_but_manager_can(self):
        cashier = User.objects.create_user(username="cashier", password="A-Long-Test-Password-2026")
        cashier.groups.add(Group.objects.create(name="Cashier"))
        self.client.force_authenticate(user=cashier)
        denied = self.client.post("/api/v1/suppliers/", {"name": "Blocked supplier"}, format="json")
        self.assertEqual(denied.status_code, 403)

        manager = User.objects.create_user(username="manager", password="A-Long-Test-Password-2026")
        manager.groups.add(Group.objects.create(name="Manager"))
        self.client.force_authenticate(user=manager)
        allowed = self.client.post("/api/v1/suppliers/", {"name": "Approved supplier"}, format="json")
        self.assertEqual(allowed.status_code, 201)
