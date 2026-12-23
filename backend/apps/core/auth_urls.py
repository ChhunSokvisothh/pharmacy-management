from django.urls import path

from .auth_views import CsrfCookieView, LoginView, SessionView
from .settings_views import PharmacySettingsView

urlpatterns = [
    path("auth/csrf/", CsrfCookieView.as_view(), name="auth-csrf"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/session/", SessionView.as_view(), name="auth-session"),
    path("settings/pharmacy/", PharmacySettingsView.as_view(), name="pharmacy-settings"),
]
