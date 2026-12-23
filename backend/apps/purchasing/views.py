import uuid
from decimal import Decimal

from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from apps.catalog.models import Product
from rest_framework.permissions import IsAuthenticated
from apps.catalog.permissions import AuthenticatedOrLocalDevelopment, IsManagerOrAdmin
from apps.sales.models import StockMovement
from .models import Purchase, PurchaseItem, StockBatch, Supplier
from .serializers import PurchaseCreateSerializer, PurchaseSerializer, SupplierSerializer


class SupplierViewSet(viewsets.ModelViewSet):
    queryset = Supplier.objects.all()
    serializer_class = SupplierSerializer
    permission_classes = [AuthenticatedOrLocalDevelopment]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "contact_person", "phone", "email"]
    ordering_fields = ["name", "created_at"]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_permissions(self):
        permission = IsAuthenticated if self.request.method in ("GET", "HEAD", "OPTIONS") else IsManagerOrAdmin
        return [permission()]

    def get_queryset(self):
        queryset = super().get_queryset()
        active = self.request.query_params.get("active")
        if active in {"true", "false"}:
            queryset = queryset.filter(is_active=(active == "true"))
        return queryset


class PurchaseViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Purchase.objects.select_related("supplier").prefetch_related("items__product").all()
    serializer_class = PurchaseSerializer
    permission_classes = [AuthenticatedOrLocalDevelopment]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["reference", "invoice_number", "supplier__name", "items__product__name"]
    ordering_fields = ["received_at", "subtotal"]

    def get_permissions(self):
        permission = IsAuthenticated if self.request.method in ("GET", "HEAD", "OPTIONS") else IsManagerOrAdmin
        return [permission()]

    def create(self, request):
        serializer = PurchaseCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        with transaction.atomic():
            supplier = None
            if data.get("supplier_id"):
                supplier = Supplier.objects.select_for_update().filter(id=data["supplier_id"], is_active=True).first()
                if supplier is None:
                    raise ValidationError({"supplier_id": "Supplier not found or inactive."})

            products = list(
                Product.objects.select_for_update().filter(
                    id__in=[line["product_id"] for line in data["items"]], is_active=True
                ).order_by("id")
            )
            by_id = {product.id: product for product in products}
            if len(by_id) != len({line["product_id"] for line in data["items"]}):
                raise ValidationError({"items": "One or more products do not exist or are inactive."})

            reference = f"PUR-{timezone.now():%Y%m%d}-{uuid.uuid4().hex[:8].upper()}"
            purchase = Purchase.objects.create(
                reference=reference, supplier=supplier,
                invoice_number=data.get("invoice_number", ""), currency=data["currency"],
                exchange_rate_to_usd=data["exchange_rate_to_usd"], notes=data.get("notes", ""),
            )
            total = Decimal("0")
            for line in data["items"]:
                product = by_id[line["product_id"]]
                quantity = line["quantity"]
                unit_cost = line["unit_cost"]
                line_total = (quantity * unit_cost).quantize(Decimal("0.01"))
                cost_usd = unit_cost / data["exchange_rate_to_usd"]
                previous_qty = product.stock_quantity
                new_qty = previous_qty + quantity
                if new_qty > 0:
                    product.average_cost_usd = (
                        (previous_qty * product.average_cost_usd + quantity * cost_usd) / new_qty
                    ).quantize(Decimal("0.0001"))
                product.stock_quantity = new_qty
                product.save(update_fields=["stock_quantity", "average_cost_usd", "updated_at"])
                item = PurchaseItem.objects.create(
                    purchase=purchase, product=product, quantity=quantity,
                    unit_cost=unit_cost, line_total=line_total,
                    expiry_date=line.get("expiry_date"), batch_number=line.get("batch_number", ""),
                )
                StockBatch.objects.create(
                    product=product, purchase_item=item, batch_number=item.batch_number,
                    expiry_date=item.expiry_date, quantity_received=quantity, quantity_remaining=quantity,
                )
                StockMovement.objects.create(
                    product=product, movement_type="purchase", quantity_delta=quantity,
                    quantity_after=new_qty, reference=reference,
                    note=f"Received purchase {reference}",
                )
                total += line_total
            purchase.subtotal = total.quantize(Decimal("0.01"))
            purchase.save(update_fields=["subtotal"])

        purchase = self.get_queryset().get(pk=purchase.pk)
        return Response(PurchaseSerializer(purchase).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        purchases = self.get_queryset()
        today = timezone.localdate()
        today_purchases = purchases.filter(received_at__date=today)
        return Response({
            "purchase_count": purchases.count(),
            "received_today": today_purchases.count(),
            "spent_today_usd": str(sum(
                (p.subtotal / p.exchange_rate_to_usd for p in today_purchases),
                Decimal("0"),
            ).quantize(Decimal("0.01"))),
        })
