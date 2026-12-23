from decimal import Decimal

from django.db import transaction
from django.db.models import Count, F
from rest_framework import filters, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Category, Product
from rest_framework.permissions import IsAuthenticated
from .permissions import AuthenticatedOrLocalDevelopment, IsManagerOrAdmin
from .serializers import CategorySerializer, ProductSerializer, StockAdjustmentSerializer
from apps.purchasing.models import StockBatch
from apps.sales.models import StockMovement


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.annotate(product_count=Count("products")).all()
    serializer_class = CategorySerializer
    permission_classes = [AuthenticatedOrLocalDevelopment]
    search_fields = ["name"]
    ordering_fields = ["name", "created_at"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        permission = IsAuthenticated if self.request.method in ("GET", "HEAD", "OPTIONS") else IsManagerOrAdmin
        return [permission()]


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.select_related("category").prefetch_related("prices").all()
    serializer_class = ProductSerializer
    permission_classes = [AuthenticatedOrLocalDevelopment]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "generic_name", "barcode", "category__name"]
    ordering_fields = ["name", "stock_quantity", "created_at", "updated_at"]
    ordering = ["name"]

    def get_permissions(self):
        permission = IsAuthenticated if self.request.method in ("GET", "HEAD", "OPTIONS") else IsManagerOrAdmin
        return [permission()]

    def get_queryset(self):
        queryset = super().get_queryset()
        active = self.request.query_params.get("active")
        low_stock = self.request.query_params.get("low_stock")
        category = self.request.query_params.get("category")
        if active in {"true", "false"}:
            queryset = queryset.filter(is_active=(active == "true"))
        if low_stock == "true":
            queryset = queryset.filter(stock_quantity__lte=F("low_stock_threshold"))
        if category:
            queryset = queryset.filter(category_id=category)
        return queryset

    @action(detail=False, methods=["get"])
    def summary(self, request):
        products = self.get_queryset().filter(is_active=True)
        return Response({
            "total_products": products.count(),
            "low_stock": products.filter(stock_quantity__lte=F("low_stock_threshold")).count(),
            "out_of_stock": products.filter(stock_quantity=0).count(),
        })

    @action(detail=True, methods=["post"], url_path="adjust-stock")
    def adjust_stock(self, request, pk=None):
        serializer = StockAdjustmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        quantity = serializer.validated_data["quantity"]
        self.get_object()
        with transaction.atomic():
            product = Product.objects.select_for_update().get(pk=pk)
            delta = quantity - product.stock_quantity
            if delta:
                # Removals that exceed unbatched stock come out of the earliest
                # expiring batches first, which covers disposal of expired stock.
                batches = list(
                    StockBatch.objects.select_for_update()
                    .filter(product=product, quantity_remaining__gt=0)
                    .order_by(F("expiry_date").asc(nulls_last=True), "received_at")
                )
                excess = max(Decimal("0"), sum((b.quantity_remaining for b in batches), Decimal("0")) - quantity)
                for batch in batches:
                    if excess <= 0:
                        break
                    taken = min(batch.quantity_remaining, excess)
                    batch.quantity_remaining -= taken
                    batch.save(update_fields=["quantity_remaining"])
                    excess -= taken
                product.stock_quantity = quantity
                product.save(update_fields=["stock_quantity", "updated_at"])
                StockMovement.objects.create(
                    product=product, movement_type="adjustment", quantity_delta=delta,
                    quantity_after=quantity, note=serializer.validated_data["reason"],
                )
        return Response(ProductSerializer(self.get_queryset().get(pk=pk)).data)
