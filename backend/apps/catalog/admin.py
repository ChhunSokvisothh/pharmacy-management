from django.contrib import admin

from .models import Category, Product, ProductPrice


class ProductPriceInline(admin.TabularInline):
    model = ProductPrice
    extra = 0


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "barcode", "stock_quantity", "unit", "is_active")
    list_filter = ("is_active", "track_expiry", "category")
    search_fields = ("name", "generic_name", "barcode")
    inlines = [ProductPriceInline]


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "is_active")
    search_fields = ("name",)
