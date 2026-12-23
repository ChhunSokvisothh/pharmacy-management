from django.db.models import Count, F
from rest_framework import filters, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Category, Product
from rest_framework.permissions import IsAuthenticated
from .permissions import AuthenticatedOrLocalDevelopment, IsManagerOrAdmin
from .serializers import CategorySerializer, ProductSerializer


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
