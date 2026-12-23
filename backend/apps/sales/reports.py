import csv
from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Count, DecimalField, ExpressionWrapper, F, Sum
from django.db.models.functions import TruncDate
from django.http import HttpResponse
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalog.models import Product
from apps.catalog.permissions import IsManagerOrAdmin
from apps.core.models import PharmacySettings
from apps.purchasing.models import Purchase, StockBatch
from .models import Sale, SaleItem


def _date_range(request):
    today = timezone.localdate()
    try:
        end = date.fromisoformat(request.query_params.get("end_date", today.isoformat()))
        start = date.fromisoformat(request.query_params.get("start_date", (today - timedelta(days=29)).isoformat()))
    except ValueError:
        from rest_framework.exceptions import ValidationError
        raise ValidationError({"date": "Dates must use YYYY-MM-DD."})
    if start > end:
        from rest_framework.exceptions import ValidationError
        raise ValidationError({"date": "Start date must be on or before end date."})
    if (end - start).days > 366:
        from rest_framework.exceptions import ValidationError
        raise ValidationError({"date": "Choose a period of 366 days or fewer."})
    return start, end


def _safe_cell(value):
    """Stop spreadsheet apps from running user-entered text as a formula."""
    text = str(value)
    return f"'{text}" if text.lstrip().startswith(("=", "+", "-", "@")) or text.startswith(("\t", "\r")) else text


def _sales_for_period(start, end):
    return Sale.objects.filter(
        status="completed",
        created_at__date__gte=start,
        created_at__date__lte=end,
    )


class ReportsOverviewView(APIView):
    permission_classes = [IsManagerOrAdmin]

    def get(self, request):
        start, end = _date_range(request)
        sales = _sales_for_period(start, end)
        sales_by_currency = list(
            sales.values("currency").annotate(total=Sum("total"), transactions=Count("id")).order_by("currency")
        )
        units_sold = SaleItem.objects.filter(sale__in=sales).aggregate(total=Sum("quantity"))["total"] or Decimal("0")
        daily = list(
            sales.annotate(day=TruncDate("created_at"))
            .values("day", "currency")
            .annotate(total=Sum("total"), transactions=Count("id"))
            .order_by("day", "currency")
        )
        payment_methods = list(
            sales.values("payment_method", "currency").annotate(transactions=Count("id"), total=Sum("total")).order_by("payment_method", "currency")
        )
        top_products = list(
            SaleItem.objects.filter(sale__in=sales)
            .values("product_name", "sale__currency")
            .annotate(quantity=Sum("quantity"), revenue=Sum("line_total"))
            .order_by("sale__currency", "-revenue")
        )

        ranked_products = []
        currency_counts = {"USD": 0, "KHR": 0}
        for row in top_products:
            currency = row["sale__currency"]
            if currency_counts[currency] < 10:
                ranked_products.append(row)
                currency_counts[currency] += 1
        top_products = ranked_products

        purchases = Purchase.objects.filter(received_at__date__gte=start, received_at__date__lte=end)
        purchase_spend_usd = purchases.aggregate(
            total=Sum(ExpressionWrapper(
                F("subtotal") / F("exchange_rate_to_usd"),
                output_field=DecimalField(max_digits=20, decimal_places=4),
            ))
        )["total"] or Decimal("0")
        purchase_spend_usd = purchase_spend_usd.quantize(Decimal("0.01"))

        today = timezone.localdate()
        shop = PharmacySettings.objects.filter(pk=1).first()
        warning_days = min(shop.expiry_warning_days if shop else 90, 3650)
        active_products = Product.objects.filter(is_active=True)
        low_stock = active_products.filter(stock_quantity__lte=F("low_stock_threshold")).count()
        batches = StockBatch.objects.filter(quantity_remaining__gt=0, expiry_date__isnull=False)
        expired_batches = batches.filter(expiry_date__lt=today)
        expiring_batches = batches.filter(expiry_date__gte=today, expiry_date__lte=today + timedelta(days=warning_days))
        stock_value = active_products.aggregate(
            total=Sum(ExpressionWrapper(
                F("stock_quantity") * F("average_cost_usd"),
                output_field=DecimalField(max_digits=26, decimal_places=4),
            ))
        )["total"] or Decimal("0")
        stock_value = stock_value.quantize(Decimal("0.01"))

        return Response({
            "period": {"start_date": start.isoformat(), "end_date": end.isoformat()},
            "sales": {
                "transactions": sum(row["transactions"] for row in sales_by_currency),
                "units_sold": str(units_sold),
                "by_currency": [
                    {"currency": row["currency"], "total": str(row["total"] or 0), "transactions": row["transactions"]}
                    for row in sales_by_currency
                ],
            },
            "daily_sales": [
                {"date": row["day"].isoformat(), "currency": row["currency"], "total": str(row["total"] or 0), "transactions": row["transactions"]}
                for row in daily
            ],
            "payment_methods": [
                {"method": row["payment_method"], "currency": row["currency"], "transactions": row["transactions"], "total": str(row["total"] or 0)}
                for row in payment_methods
            ],
            "top_products": [
                {"product_name": row["product_name"], "currency": row["sale__currency"], "quantity": str(row["quantity"]), "revenue": str(row["revenue"])}
                for row in top_products
            ],
            "purchases": {"count": purchases.count(), "spend_usd": str(purchase_spend_usd)},
            "inventory": {
                "active_products": active_products.count(),
                "units_on_hand": str(active_products.aggregate(total=Sum("stock_quantity"))["total"] or 0),
                "stock_value_usd": str(stock_value),
                "low_stock_products": low_stock,
                "expired_batches": expired_batches.count(),
                "expiring_batches": expiring_batches.count(),
                "expiry_warning_days": warning_days,
            },
        })


class SalesCsvExportView(APIView):
    permission_classes = [IsManagerOrAdmin]

    def get(self, request):
        start, end = _date_range(request)
        rows = Sale.objects.filter(
            status="completed", created_at__date__gte=start, created_at__date__lte=end
        ).prefetch_related("items").order_by("created_at")
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="sales-{start}-{end}.csv"'
        response.write("\ufeff")
        writer = csv.writer(response)
        writer.writerow(["Receipt", "Date", "Currency", "Payment method", "Product", "Quantity", "Unit price", "Line total", "Sale total"])
        for sale in rows:
            for item in sale.items.all():
                writer.writerow([
                    sale.receipt_number, timezone.localtime(sale.created_at).isoformat(),
                    sale.currency, sale.payment_method, _safe_cell(item.product_name),
                    item.quantity, item.unit_price, item.line_total, sale.total,
                ])
        return response
