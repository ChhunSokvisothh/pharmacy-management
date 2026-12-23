from rest_framework.permissions import BasePermission, IsAuthenticated


class AuthenticatedOrLocalDevelopment(IsAuthenticated):
    """Compatibility alias retained for existing views. Login is always required."""
    pass


class IsManagerOrAdmin(BasePermission):
    """Only managers, administrators and Django superusers may change master data."""

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user and user.is_authenticated and (
                user.is_superuser or user.groups.filter(name__in=["Administrator", "Manager"]).exists()
            )
        )
