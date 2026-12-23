from django.conf import settings
from rest_framework.permissions import BasePermission


class AuthenticatedOrLocalDevelopment(BasePermission):
    """Allow unauthenticated CRUD only in DEBUG; production requires login."""

    def has_permission(self, request, view):
        return bool(settings.DEBUG or (request.user and request.user.is_authenticated))
