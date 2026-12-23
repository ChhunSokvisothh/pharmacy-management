from rest_framework.permissions import BasePermission, IsAuthenticated


class AuthenticatedOrLocalDevelopment(IsAuthenticated):
    """Deprecated compatibility alias. Authentication is always required."""
    pass
