from django.contrib import admin

from .models import Purchase, PurchaseItem, StockBatch, Supplier


class PurchaseItemInline(admin.TabularInline):
    model = PurchaseItem
    extra = 0
    readonly_fields = ("line_total",)


@admin.register(Purchase)
class PurchaseAdmin(admin.ModelAdmin):
    list_display = ("reference", "supplier", "invoice_number", "currency", "subtotal", "received_at")
    search_fields = ("reference", "invoice_number", "supplier__name")
    list_filter = ("currency", "received_at")
    inlines = [PurchaseItemInline]


@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = ("name", "contact_person", "phone", "is_active")
    search_fields = ("name", "contact_person", "phone")


@admin.register(StockBatch)
class StockBatchAdmin(admin.ModelAdmin):
    list_display = ("product", "batch_number", "expiry_date", "quantity_received", "quantity_remaining")
    list_filter = ("expiry_date",)
    search_fields = ("product__name", "batch_number")
    readonly_fields = ("product", "purchase_item", "quantity_received", "quantity_remaining", "received_at")
