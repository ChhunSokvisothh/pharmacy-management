from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalog.permissions import IsManagerOrAdmin
from .models import PharmacySettings


class PharmacySettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = PharmacySettings
        fields = [
            "pharmacy_name", "phone", "email", "address",
            "default_currency", "khr_per_usd", "khr_rounding_increment",
            "low_stock_default", "expiry_warning_days", "language",
            "receipt_header", "receipt_footer", "updated_at",
        ]
        read_only_fields = ["updated_at"]


class PharmacySettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        settings, _ = PharmacySettings.objects.get_or_create(pk=1)
        return Response(PharmacySettingsSerializer(settings).data)

    def patch(self, request):
        if not (request.user.is_superuser or request.user.groups.filter(
            name__in=["Administrator", "Manager"]
        ).exists()):
            return Response({"detail": "You do not have permission to change pharmacy settings."}, status=403)
        settings, _ = PharmacySettings.objects.get_or_create(pk=1)
        serializer = PharmacySettingsSerializer(settings, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
