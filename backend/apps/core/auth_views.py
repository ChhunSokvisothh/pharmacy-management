from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie, csrf_protect
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, SimpleRateThrottle
from rest_framework.views import APIView


class LoginThrottle(AnonRateThrottle):
    scope = "login"


class UsernameThrottle(SimpleRateThrottle):
    """Limits guesses per account, which a spoofed forwarded IP cannot bypass."""

    scope = "login_user"

    def get_cache_key(self, request, view):
        username = str(request.data.get("username", "")).strip().lower()[:150]
        return self.cache_format % {"scope": self.scope, "ident": username} if username else None


class CsrfCookieView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    @method_decorator(ensure_csrf_cookie)
    def get(self, request):
        return Response({"csrfToken": get_token(request)})


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [LoginThrottle, UsernameThrottle]

    @method_decorator(csrf_protect)
    def post(self, request):
        username = str(request.data.get("username", "")).strip()
        password = request.data.get("password", "")
        if not username or not isinstance(password, str) or not password:
            return Response({"detail": "Enter your username and password."}, status=status.HTTP_400_BAD_REQUEST)

        user = authenticate(request, username=username, password=password)
        if user is None:
            return Response({"detail": "The username or password is incorrect."}, status=status.HTTP_400_BAD_REQUEST)
        if not user.is_active:
            return Response({"detail": "This account is disabled. Contact the administrator."}, status=status.HTTP_403_FORBIDDEN)

        login(request, user)
        request.session.set_expiry(settings.SESSION_COOKIE_AGE)
        payload = self.user_payload(user)
        payload["csrfToken"] = get_token(request)
        return Response(payload)

    @staticmethod
    def user_payload(user):
        return {
            "id": user.pk,
            "username": user.get_username(),
            "display_name": user.get_full_name() or user.get_username(),
            "is_staff": user.is_staff,
            "is_superuser": user.is_superuser,
            "groups": list(user.groups.values_list("name", flat=True)),
        }


class SessionView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(LoginView.user_payload(request.user))

    @method_decorator(csrf_protect)
    def delete(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)
