from django.urls import path

from .views import CheckoutView
from .reports import ReportsOverviewView, SalesCsvExportView

urlpatterns = [
    path("sales/checkout/", CheckoutView.as_view(), name="sales-checkout"),
    path("reports/overview/", ReportsOverviewView.as_view(), name="reports-overview"),
    path("reports/sales.csv", SalesCsvExportView.as_view(), name="reports-sales-csv"),
]
