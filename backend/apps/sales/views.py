import uuid
from decimal import ROUND_HALF_UP, Decimal

from django.db import transaction
from django.db.models import Q
from django.db.models import F
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalog.models import Product
from apps.core.models import PharmacySettings
from apps.catalog.permissions import AuthenticatedOrLocalDevelopment
from apps.purchasing.models import StockBatch
from .models import Sale, SaleItem, StockMovement
from .serializers import CheckoutSerializer


class CheckoutView(APIView):
    permission_classes = [AuthenticatedOrLocalDevelopment]

    def post(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        key = request.headers.get("Idempotency-Key")
        try:
            idempotency_key = uuid.UUID(key) if key else None
        except (ValueError, TypeError):
            raise ValidationError({"Idempotency-Key": "Must be a valid UUID."})
        if not idempotency_key:
            raise ValidationError({"Idempotency-Key": "This header is required to prevent duplicate checkout."})

        existing = Sale.objects.filter(idempotency_key=idempotency_key).first()
        if existing:
            return self.sale_response(existing, status.HTTP_200_OK)

        data = serializer.validated_data
        with transaction.atomic():
            products = list(
                Product.objects.select_for_update()
                .filter(id__in=[item["product_id"] for item in data["items"]], is_active=True)
                .order_by("id")
            )
            by_id = {product.id: product for product in products}
            # A concurrent retry may have completed while this one waited for the lock.
            existing = Sale.objects.filter(idempotency_key=idempotency_key).first()
            if existing:
                return self.sale_response(existing, status.HTTP_200_OK)
            if len(by_id) != len(data["items"]):
                raise ValidationError({"items": "One or more products no longer exist or are inactive."})

            lines = []
            subtotal = Decimal("0")
            for item in data["items"]:
                product = by_id[item["product_id"]]
                quantity = item["quantity"]
                if product.stock_quantity < quantity:
                    raise ValidationError({"stock": f"Insufficient stock for {product.name}. Available: {product.stock_quantity}."})
                if product.track_expiry:
                    eligible = StockBatch.objects.select_for_update().filter(
                        product=product, quantity_remaining__gt=0
                    ).filter(Q(expiry_date__isnull=True) | Q(expiry_date__gte=timezone.localdate()))
                    all_batch_total = sum(
                        StockBatch.objects.filter(product=product).values_list("quantity_remaining", flat=True),
                        Decimal("0"),
                    )
                    eligible_total = sum((batch.quantity_remaining for batch in eligible), Decimal("0"))
                    unbatched_stock = max(Decimal("0"), product.stock_quantity - all_batch_total)
                    available = eligible_total + unbatched_stock
                    if available < quantity:
                        raise ValidationError({"stock": f"Not enough unexpired stock for {product.name}. Available: {available}."})
                price = product.prices.filter(currency=data["currency"]).first()
                if price is None or price.selling_price <= 0:
                    raise ValidationError({"price": f"{product.name} has no {data['currency']} selling price."})
                line_total = (price.selling_price * quantity).quantize(Decimal("0.01"))
                subtotal += line_total
                lines.append((product, quantity, price.selling_price, line_total))

            subtotal = subtotal.quantize(Decimal("0.01"))
            total = subtotal
            if data["currency"] == "KHR":
                shop = PharmacySettings.objects.filter(pk=1).first()
                step = Decimal(shop.khr_rounding_increment if shop else 100)
                total = ((subtotal / step).quantize(Decimal("1"), rounding=ROUND_HALF_UP) * step).quantize(Decimal("0.01"))
            if data["amount_paid"] < total:
                raise ValidationError({"amount_paid": "Amount received is less than the sale total."})

            now = timezone.localtime()
            receipt = f"PH-{now:%Y%m%d}-{uuid.uuid4().hex[:8].upper()}"
            sale = Sale.objects.create(
                receipt_number=receipt,
                idempotency_key=idempotency_key,
                currency=data["currency"],
                subtotal=subtotal,
                total=total,
                payment_method=data["payment_method"],
                amount_paid=data["amount_paid"],
                change_amount=data["amount_paid"] - total,
                created_by=request.user if request.user.is_authenticated else None,
            )
            for product, quantity, unit_price, line_total in lines:
                product.stock_quantity = F("stock_quantity") - quantity
                product.save(update_fields=["stock_quantity", "updated_at"])
                product.refresh_from_db(fields=["stock_quantity"])
                SaleItem.objects.create(
                    sale=sale, product=product, product_name=product.name, unit=product.unit,
                    quantity=quantity, unit_price=unit_price, line_total=line_total,
                    unit_cost_usd=product.average_cost_usd,
                )
                if product.track_expiry:
                    batches = list(
                        StockBatch.objects.select_for_update().filter(
                            product=product, quantity_remaining__gt=0
                        ).filter(
                            Q(expiry_date__isnull=True) | Q(expiry_date__gte=timezone.localdate())
                        ).order_by(F("expiry_date").asc(nulls_last=True), "received_at")
                    )
                    remaining = quantity
                    for batch in batches:
                        if remaining <= 0:
                            break
                        taken = min(batch.quantity_remaining, remaining)
                        batch.quantity_remaining = F("quantity_remaining") - taken
                        batch.save(update_fields=["quantity_remaining"])
                        remaining -= taken
                StockMovement.objects.create(
                    product=product, movement_type="sale", quantity_delta=-quantity,
                    quantity_after=product.stock_quantity, reference=sale.receipt_number,
                )

        sale.refresh_from_db()
        return self.sale_response(sale, status.HTTP_201_CREATED)

    @staticmethod
    def sale_response(sale, response_status):
        return Response({
            "id": str(sale.id),
            "receipt_number": sale.receipt_number,
            "currency": sale.currency,
            "subtotal": str(sale.subtotal),
            "total": str(sale.total),
            "payment_method": sale.payment_method,
            "amount_paid": str(sale.amount_paid),
            "change_amount": str(sale.change_amount),
            "created_at": sale.created_at,
            "items": [{
                "product_name": item.product_name,
                "unit": item.unit,
                "quantity": str(item.quantity),
                "unit_price": str(item.unit_price),
                "line_total": str(item.line_total),
            } for item in sale.items.all()],
        }, status=response_status)
